#include <efi.h>
#include <quickjs.h>

#include "system.h"

extern const char os_bundle[];
extern const char os_bundle_end[];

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
        JS_SetPropertyStr(context, console, methods[index], JS_NewCFunction(context, js_console_log, methods[index], 1));
    }

    JSValue global = JS_GetGlobalObject(context);
    JS_SetPropertyStr(context, global, "console", console);
    JS_FreeValue(context, global);
}

void rejection_tracker(JSContext *ctx, JSValueConst promise, JSValueConst reason, bool is_handled, void *opaque) {
    if (!is_handled) {
        const char *err_str = JS_ToCString(ctx, reason);
        serial_print("Unhandled Promise Rejection: ");
        serial_print(err_str ? err_str : "[unknown]");
        serial_print("\r\n");

        if (err_str) {
            JS_FreeCString(ctx, err_str);
        }
    }
}

EFI_STATUS EFIAPI efi_main(EFI_HANDLE image, EFI_SYSTEM_TABLE *system_table) {
    st = system_table;

    st->ConOut->ClearScreen(st->ConOut);

    st->BootServices->SetWatchdogTimer(0, 0, 0, NULL);

    JSRuntime *runtime = JS_NewRuntime();
    JS_SetHostPromiseRejectionTracker(runtime, rejection_tracker, NULL);
    serial_print(runtime ? "QuickJS started\r\n" : "QuickJS failed\r\n");

    // uefi only allows us 128KB
    JS_SetMaxStackSize(runtime, 96 * 1024);

    JSContext *context = JS_NewContext(runtime);
    add_console(context);

    JSValue result = JS_Eval(context, os_bundle, os_bundle_end - os_bundle, "ollieos.js", JS_EVAL_TYPE_MODULE);

    JSContext *job_context;
    while (JS_ExecutePendingJob(runtime, &job_context) > 0) {}

    if (JS_IsException(result)) {
        result = JS_GetException(context);
    } else if (JS_PromiseState(context, result) == JS_PROMISE_REJECTED) {
        result = JS_PromiseResult(context, result);
    }

    const char *text = JS_ToCString(context, result);
    serial_print(text);

    JS_FreeCString(context, text);
    JS_FreeValue(context, result);

    for (;;) {}
}
