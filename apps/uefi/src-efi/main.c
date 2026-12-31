#include <efi.h>
#include <quickjs.h>

#include "system.h"
#include "js_api.h"

extern const char os_bundle[];
extern const char os_bundle_end[];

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
    add_js_api(context);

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
