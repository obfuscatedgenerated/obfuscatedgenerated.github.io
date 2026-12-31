#include "js_api.h"
#include "system.h"
#include "malloc.h"

// reduces boilerplate by invoking newcfunction inline
static void add_func_to_object(JSContext *context, JSValue obj, const char *name, JSCFunction *func, int argc) {
    JS_SetPropertyStr(context, obj, name, JS_NewCFunction(context, func, name, argc));
}

static JSValue js_console_log(JSContext *context, JSValueConst this_value, int argc, JSValueConst *argv) {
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

// console logs output to the serial port (which qemu forwards to stdout)
static void add_console(JSContext *context) {
    const char *methods[] = {"log", "info", "warn", "error", "debug"};
    JSValue console = JS_NewObject(context);

    for (size_t index = 0; index < sizeof(methods) / sizeof(methods[0]); index++) {
        add_func_to_object(context, console, methods[index], js_console_log, 1);
    }

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "console", console);
    JS_FreeValue(context, global);
}


static JSValue js_efi_print(JSContext *context, JSValueConst this_value, int argc, JSValueConst *argv) {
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

// adds the efi object that holds the api to talk to uefi
static void add_efi(JSContext *context) {
    JSValue efi = JS_NewObject(context);

    add_func_to_object(context, efi, "print", js_efi_print, 1);

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "efi", efi);
    JS_FreeValue(context, global);
}

void add_js_api(JSContext *context) {
    add_console(context);
    add_efi(context);
}
