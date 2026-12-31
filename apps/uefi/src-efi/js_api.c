#include "js_api.h"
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

static const JSCFunctionListEntry efi_properties[] = {
        JS_CFUNC_DEF("print", 1, js_efi_print),
        JS_CFUNC_DEF("clear", 0, js_efi_clear),
        JS_CFUNC_DEF("set_cursor", 2, js_efi_set_cursor),
        JS_CFUNC_DEF("get_cursor", 0, js_efi_get_cursor),
        JS_CFUNC_DEF("show_cursor", 1, js_efi_show_cursor),
        JS_CFUNC_DEF("get_size", 0, js_efi_get_size)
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
