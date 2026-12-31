#include <efi.h>
#include <quickjs.h>

#include "system.h"
#include "disk.h"
#include "js_api.h"
#include "js_runtime.h"

extern const char os_bundle[];
extern const char os_bundle_end[];


EFI_STATUS EFIAPI efi_main(EFI_HANDLE image, EFI_SYSTEM_TABLE *system_table) {
    st = system_table;

    use_largest_text_mode();
    st->ConOut->ClearScreen(st->ConOut);

    st->BootServices->SetWatchdogTimer(0, 0, 0, NULL);

    open_keyboard();

    if (open_boot_disk(image) == EFI_SUCCESS) {
        serial_print("Initialised boot disk :)\r\n");
    } else {
        serial_print("Couldn't open the boot disk, expect to use MemoryFS\r\n");
    }

    start_clock();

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
        JSValue error = JS_GetException(context);
        log_error(context, "ollieos.js", error);
        JS_FreeValue(context, error);
    }

    JS_FreeValue(context, result);

    // call efi.on_tick callback every 10ms
    EFI_EVENT timer;
    st->BootServices->CreateEvent(EVT_TIMER, 0, NULL, NULL, &timer);
    st->BootServices->SetTimer(timer, TimerPeriodic, 100000);

    EFI_EVENT events[] = {get_key_event(), timer};

    for (;;) {
        UINTN index;
        st->BootServices->WaitForEvent(2, events, &index);

        call_on_tick(context);
        run_jobs(runtime);
    }
}
