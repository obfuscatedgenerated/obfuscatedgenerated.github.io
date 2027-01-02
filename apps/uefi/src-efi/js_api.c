#include "js_api.h"
#include "js_runtime.h"
#include "system.h"
#include "disk.h"

#include <malloc.h>
#include <string.h>
#include <stdint.h>

#define JS_FUNCTION(name) \
    static JSValue name(JSContext *context, JSValueConst this_value, int argc, JSValueConst *argv)

#define COUNT(list) (sizeof(list) / sizeof((list)[0]))

JS_FUNCTION(js_console_log) {
    for (int index = 0; index < argc; index++) {
        const char *text = JS_ToCString(context, argv[index]);

        if (text == NULL) {
            return JS_EXCEPTION;
        }

        serial_print(index > 0 ? " " : "");
        serial_print(text);
        JS_FreeCString(context, text);
    }

    serial_print("\r\n");
    return JS_UNDEFINED;
}

static const JSCFunctionListEntry console_functions[] = {
    JS_CFUNC_DEF("log", 0, js_console_log),
    JS_CFUNC_DEF("info", 0, js_console_log),
    JS_CFUNC_DEF("warn", 0, js_console_log),
    JS_CFUNC_DEF("error", 0, js_console_log),
    JS_CFUNC_DEF("debug", 0, js_console_log),
};

// console logs output to the serial port (which qemu forwards to stdout)
static void add_console(JSContext *context) {
    JSValue console = JS_NewObject(context);
    JS_SetPropertyFunctionList(context, console, console_functions, COUNT(console_functions));

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "console", console);
    JS_FreeValue(context, global);
}

static JSValue throw_status(JSContext *context, EFI_STATUS status) {
    switch (status) {
        case EFI_NOT_FOUND: return JS_ThrowInternalError(context, "File not found");
        case EFI_WRITE_PROTECTED: return JS_ThrowInternalError(context, "Disk is read-only");
        case EFI_ACCESS_DENIED: return JS_ThrowInternalError(context, "Access denied");
        case EFI_VOLUME_FULL: return JS_ThrowInternalError(context, "Disk is full");
        case EFI_INVALID_PARAMETER: return JS_ThrowInternalError(context, "Invalid path");
        default: return JS_ThrowInternalError(context, "Disk error %llx", (unsigned long long)status);
    }
}

// returns NULL if it threw, otherwise needs freeing
static CHAR16 *to_efi_string(JSContext *context, JSValueConst value) {
    size_t length;
    const uint16_t *text = JS_ToCStringLenUTF16(context, &length, value);

    if (text == NULL) {
        return NULL;
    }

    // quickjs doesnt null terminate
    CHAR16 *terminated = malloc((length + 1) * sizeof(CHAR16));

    if (terminated == NULL) {
        JS_FreeCStringUTF16(context, text);
        JS_ThrowOutOfMemory(context);
        return NULL;
    }

    memcpy(terminated, text, length * sizeof(CHAR16));
    terminated[length] = 0;

    JS_FreeCStringUTF16(context, text);
    return terminated;
}

JS_FUNCTION(js_efi_print) {
    CHAR16 *text = to_efi_string(context, argv[0]);

    if (text == NULL) {
        return JS_EXCEPTION;
    }

    print(text);
    free(text);

    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_clear) {
    st->ConOut->ClearScreen(st->ConOut);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_set_cursor) {
    int32_t x, y;

    if (JS_ToInt32(context, &x, argv[0]) || JS_ToInt32(context, &y, argv[1])) {
        return JS_EXCEPTION;
    }

    st->ConOut->SetCursorPosition(st->ConOut, x, y);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_get_cursor) {
    JSValue cursor = JS_NewObject(context);
    JS_SetPropertyStr(context, cursor, "x", JS_NewInt32(context, st->ConOut->Mode->CursorColumn));
    JS_SetPropertyStr(context, cursor, "y", JS_NewInt32(context, st->ConOut->Mode->CursorRow));

    return cursor;
}

JS_FUNCTION(js_efi_show_cursor) {
    st->ConOut->EnableCursor(st->ConOut, JS_ToBool(context, argv[0]));
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_get_size) {
    UINTN cols, rows;
    st->ConOut->QueryMode(st->ConOut, st->ConOut->Mode->Mode, &cols, &rows);

    JSValue size = JS_NewObject(context);
    JS_SetPropertyStr(context, size, "x", JS_NewUint64(context, cols));
    JS_SetPropertyStr(context, size, "y", JS_NewUint64(context, rows));

    return size;
}

JS_FUNCTION(js_efi_set_color) {
    int32_t fg, bg;

    if (JS_ToInt32(context, &fg, argv[0]) || JS_ToInt32(context, &bg, argv[1])) {
        return JS_EXCEPTION;
    }

    if (fg < 0 || fg >= 16 || bg < 0 || bg >= 8) {
        return JS_ThrowRangeError(context, "color out of range: %d, %d", fg, bg);
    }

    st->ConOut->SetAttribute(st->ConOut, fg | bg << 4);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_read_key) {
    EFI_INPUT_KEY key;

    if (!read_key(&key)) {
        return JS_UNDEFINED;
    }

    JSValue result = JS_NewObject(context);
    JS_SetPropertyStr(context, result, "char", JS_NewStringUTF16(context, &key.UnicodeChar, key.UnicodeChar ? 1 : 0));
    JS_SetPropertyStr(context, result, "scancode", JS_NewInt32(context, key.ScanCode));

    return result;
}

JS_FUNCTION(js_efi_now) {
    return JS_NewFloat64(context, clock_ms());
}

JS_FUNCTION(js_efi_shutdown) {
    st->RuntimeServices->ResetSystem(EfiResetShutdown, EFI_SUCCESS, 0, NULL);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_reboot) {
    st->RuntimeServices->ResetSystem(EfiResetCold, EFI_SUCCESS, 0, NULL);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_on_tick) {
    if (!JS_IsFunction(context, argv[0])) {
        return JS_ThrowTypeError(context, "on_tick needs a function");
    }

    set_tick_handler(context, argv[0]);
    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_get_memory) {
    JSMemoryUsage usage;
    JS_ComputeMemoryUsage(JS_GetRuntime(context), &usage);

    JSValue memory = JS_NewObject(context);
    JS_SetPropertyStr(context, memory, "used", JS_NewFloat64(context, (double)usage.malloc_size));
    JS_SetPropertyStr(context, memory, "free", JS_NewFloat64(context, (double)get_free_memory()));

    return memory;
}

JS_FUNCTION(js_efi_read_file) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    void *data;
    size_t size;
    EFI_STATUS status = disk_read_file(path, &data, &size);
    free(path);

    if (status != EFI_SUCCESS) {
        return throw_status(context, status);
    }

    JSValue result = JS_NewUint8ArrayCopy(context, data, size);
    free(data);
    return result;
}

JS_FUNCTION(js_efi_write_file) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    size_t size;
    uint8_t *data = JS_GetUint8Array(context, &size, argv[1]);

    if (data == NULL) {
        free(path);
        return JS_EXCEPTION;
    }

    EFI_STATUS status = disk_write_file(path, data, size);
    free(path);

    if (status != EFI_SUCCESS) {
        return throw_status(context, status);
    }

    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_delete) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    EFI_STATUS status = disk_delete(path);
    free(path);

    if (status != EFI_SUCCESS) {
        return throw_status(context, status);
    }

    return JS_UNDEFINED;
}

JS_FUNCTION(js_efi_make_dir) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    EFI_STATUS status = disk_make_dir(path);
    free(path);

    if (status != EFI_SUCCESS) {
        return throw_status(context, status);
    }

    return JS_UNDEFINED;
}

struct dir_listing {
    JSContext *context;
    JSValue entries;
    uint32_t count;
};

static void add_dir_entry(const CHAR16 *name, int is_dir, void *data) {
    struct dir_listing *listing = data;
    JSContext *context = listing->context;

    size_t length = 0;
    while (name[length] != 0) {
        length++;
    }

    JSValue entry = JS_NewObject(context);
    JS_SetPropertyStr(context, entry, "name", JS_NewStringUTF16(context, name, length));
    JS_SetPropertyStr(context, entry, "is_dir", JS_NewBool(context, is_dir));
    JS_SetPropertyUint32(context, listing->entries, listing->count++, entry);
}

JS_FUNCTION(js_efi_list_dir) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    struct dir_listing listing = {context, JS_NewArray(context), 0};
    EFI_STATUS status = disk_list_dir(path, add_dir_entry, &listing);
    free(path);

    if (status != EFI_SUCCESS) {
        JS_FreeValue(context, listing.entries);
        return throw_status(context, status);
    }

    return listing.entries;
}

JS_FUNCTION(js_efi_get_info) {
    CHAR16 *path = to_efi_string(context, argv[0]);

    if (path == NULL) {
        return JS_EXCEPTION;
    }

    int is_dir;
    size_t size;
    EFI_STATUS status = disk_get_info(path, &is_dir, &size);
    free(path);

    if (status == EFI_NOT_FOUND) {
        return JS_UNDEFINED;
    }

    if (status != EFI_SUCCESS) {
        return throw_status(context, status);
    }

    JSValue info = JS_NewObject(context);
    JS_SetPropertyStr(context, info, "is_dir", JS_NewBool(context, is_dir));
    JS_SetPropertyStr(context, info, "size", JS_NewInt64(context, size));

    return info;
}

#define EFI_COLOR(name) JS_PROP_INT32_DEF(#name, EFI_##name, JS_PROP_ENUMERABLE)

static const JSCFunctionListEntry efi_properties[] = {
        JS_CFUNC_DEF("print", 1, js_efi_print),
        JS_CFUNC_DEF("clear", 0, js_efi_clear),
        JS_CFUNC_DEF("read_key", 0, js_efi_read_key),

        JS_CFUNC_DEF("set_cursor", 2, js_efi_set_cursor),
        JS_CFUNC_DEF("get_cursor", 0, js_efi_get_cursor),
        JS_CFUNC_DEF("show_cursor", 1, js_efi_show_cursor),

        JS_CFUNC_DEF("get_size", 0, js_efi_get_size),

        JS_CFUNC_DEF("now", 0, js_efi_now),

        JS_CFUNC_DEF("shutdown", 0, js_efi_shutdown),
        JS_CFUNC_DEF("reboot", 0, js_efi_reboot),

        JS_CFUNC_DEF("on_tick", 1, js_efi_on_tick),

        JS_CFUNC_DEF("get_memory", 0, js_efi_get_memory),

        JS_CFUNC_DEF("read_file", 1, js_efi_read_file),
        JS_CFUNC_DEF("write_file", 2, js_efi_write_file),
        JS_CFUNC_DEF("delete", 1, js_efi_delete),
        JS_CFUNC_DEF("make_dir", 1, js_efi_make_dir),
        JS_CFUNC_DEF("list_dir", 1, js_efi_list_dir),
        JS_CFUNC_DEF("get_info", 1, js_efi_get_info),

        JS_CFUNC_DEF("set_color", 2, js_efi_set_color),
        EFI_COLOR(BLACK),
        EFI_COLOR(BLUE),
        EFI_COLOR(GREEN),
        EFI_COLOR(CYAN),
        EFI_COLOR(RED),
        EFI_COLOR(MAGENTA),
        EFI_COLOR(BROWN),
        EFI_COLOR(LIGHTGRAY),
        EFI_COLOR(BRIGHT)
};

// adds the efi object that holds the api to talk to uefi
static void add_efi(JSContext *context) {
    JSValue efi = JS_NewObject(context);
    JS_SetPropertyFunctionList(context, efi, efi_properties, COUNT(efi_properties));

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "efi", efi);
    JS_FreeValue(context, global);
}

JS_FUNCTION(js_native_load_module) {
    size_t length;
    const char *source = JS_ToCStringLen(context, &length, argv[0]);

    const char *source_url = JS_ToCString(context, argv[1]);

    JSValue compilation = JS_Eval(context, source, length, source_url, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
    if (JS_IsException(compilation)) {
        return JS_EXCEPTION;
    }

    JSModuleDef *module = JS_VALUE_GET_PTR(compilation);
    JSValue promise = JS_EvalFunction(context, compilation);

    if (JS_IsException(promise)) {
        return JS_EXCEPTION;
    }

    JSValue exports = JS_GetModuleNamespace(context, module);

    JSValue result = JS_NewObject(context);
    JS_SetPropertyStr(context, result, "evaluated", promise);
    JS_SetPropertyStr(context, result, "exports", exports);

    return result;
}

JS_FUNCTION(js_native_decode_utf8) {
    size_t size;
    uint8_t *data = JS_GetUint8Array(context, &size, argv[0]);

    if (data == NULL) {
        return JS_EXCEPTION;
    }

    return JS_NewStringLen(context, (const char *)data, size);
}

JS_FUNCTION(js_native_encode_utf8) {
    size_t length;
    const char *text = JS_ToCStringLen(context, &length, argv[0]);

    if (text == NULL) {
        return JS_EXCEPTION;
    }

    JSValue data = JS_NewUint8ArrayCopy(context, (const uint8_t *)text, length);
    JS_FreeCString(context, text);

    return data;
}

static const JSCFunctionListEntry native_functions[] = {
        JS_CFUNC_DEF("load_module", 2, js_native_load_module),
        JS_CFUNC_DEF("decode_utf8", 1, js_native_decode_utf8),
        JS_CFUNC_DEF("encode_utf8", 1, js_native_encode_utf8)
};

static void add_native(JSContext *context) {
    JSValue native = JS_NewObject(context);
    JS_SetPropertyFunctionList(context, native, native_functions, COUNT(native_functions));

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "native", native);
    JS_FreeValue(context, global);
}

void add_js_api(JSContext *context) {
    add_console(context);
    add_efi(context);
    add_native(context);
}
