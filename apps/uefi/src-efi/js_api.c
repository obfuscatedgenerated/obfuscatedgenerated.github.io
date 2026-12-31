#include "js_api.h"
#include "js_runtime.h"
#include "system.h"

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

JS_FUNCTION(js_efi_print) {
    size_t length;
    const uint16_t *text = JS_ToCStringLenUTF16(context, &length, argv[0]);

    if (text == NULL) {
        return JS_EXCEPTION;
    }

    // quickjs doesnt null terminate
    CHAR16 *terminated = malloc((length + 1) * sizeof(CHAR16));

    if (terminated == NULL) {
        JS_FreeCStringUTF16(context, text);
        return JS_ThrowOutOfMemory(context);
    }

    memcpy(terminated, text, length * sizeof(CHAR16));
    terminated[length] = 0;

    print(terminated);

    free(terminated);
    JS_FreeCStringUTF16(context, text);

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

    if (st->ConIn->ReadKeyStroke(st->ConIn, &key) != EFI_SUCCESS) {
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

#define EFI_COLOR(name) JS_PROP_INT32_DEF(#name, EFI_##name, JS_PROP_ENUMERABLE)

static const JSCFunctionListEntry efi_properties[] = {
        JS_CFUNC_DEF("print", 1, js_efi_print),
        JS_CFUNC_DEF("clear", 0, js_efi_clear),
        JS_CFUNC_DEF("set_cursor", 2, js_efi_set_cursor),
        JS_CFUNC_DEF("get_cursor", 0, js_efi_get_cursor),
        JS_CFUNC_DEF("show_cursor", 1, js_efi_show_cursor),
        JS_CFUNC_DEF("get_size", 0, js_efi_get_size),
        JS_CFUNC_DEF("set_color", 2, js_efi_set_color),
        JS_CFUNC_DEF("read_key", 0, js_efi_read_key),
        JS_CFUNC_DEF("now", 0, js_efi_now),
        JS_CFUNC_DEF("shutdown", 0, js_efi_shutdown),
        JS_CFUNC_DEF("reboot", 0, js_efi_reboot),
        JS_CFUNC_DEF("on_tick", 1, js_efi_on_tick),
        JS_CFUNC_DEF("get_memory", 0, js_efi_get_memory),
        EFI_COLOR(BLACK),
        EFI_COLOR(BLUE),
        EFI_COLOR(GREEN),
        EFI_COLOR(CYAN),
        EFI_COLOR(RED),
        EFI_COLOR(MAGENTA),
        EFI_COLOR(BROWN),
        EFI_COLOR(LIGHTGRAY),
        EFI_COLOR(BRIGHT),
};

// adds the efi object that holds the api to talk to uefi
static void add_efi(JSContext *context) {
    JSValue efi = JS_NewObject(context);
    JS_SetPropertyFunctionList(context, efi, efi_properties, COUNT(efi_properties));

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "efi", efi);
    JS_FreeValue(context, global);
}

void add_js_api(JSContext *context) {
    add_console(context);
    add_efi(context);
}
