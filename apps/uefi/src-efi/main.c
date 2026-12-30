#include <efi.h>
#include <quickjs.h>

#include "system.h"

EFI_STATUS EFIAPI efi_main(EFI_HANDLE image, EFI_SYSTEM_TABLE *system_table) {
    st = system_table;

    st->ConOut->ClearScreen(st->ConOut);

    st->BootServices->SetWatchdogTimer(0, 0, 0, NULL);

    JSRuntime *runtime = JS_NewRuntime();
    print(runtime ? L"QuickJS started\r\n" : L"QuickJS failed\r\n");

    // uefi only allows us 128KB
    JS_SetMaxStackSize(runtime, 96 * 1024);

    JSContext *context = JS_NewContext(runtime);

    const char *code = "0.1 + 0.2";
    JSValue result = JS_Eval(context, code, strlen(code), "willy.js", JS_EVAL_TYPE_GLOBAL);

    if (JS_IsException(result)) {
        result = JS_GetException(context);
    }

    const char *text = JS_ToCString(context, result);
    printf("%s\n", text);

    JS_FreeCString(context, text);
    JS_FreeValue(context, result);

    for (;;) {}
}
