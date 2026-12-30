#include <efi.h>
#include <quickjs.h>

#include "system.h"

EFI_STATUS EFIAPI efi_main(EFI_HANDLE image, EFI_SYSTEM_TABLE *system_table) {
    st = system_table;

    st->ConOut->ClearScreen(st->ConOut);
    print(L"Bello\r\n");

    st->BootServices->SetWatchdogTimer(0, 0, 0, NULL);

    JSRuntime *runtime = JS_NewRuntime();
    print(runtime ? L"QuickJS started\r\n" : L"QuickJS failed\r\n");

    for (;;) {
        EFI_INPUT_KEY key = read_key();
        CHAR16 str[2] = {key.UnicodeChar, 0};

        // enter recieved as \r, treat as \r\n here only
        print(key.UnicodeChar == L'\r' ? L"\r\n" : str);
    }
}
