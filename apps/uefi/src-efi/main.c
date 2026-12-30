#include <efi.h>
#include <quickjs.h>

static EFI_SYSTEM_TABLE *st;

void print(IN CHAR16 *string) {
    st->ConOut->OutputString(st->ConOut, string);
}

EFI_INPUT_KEY read_key() {
    EFI_INPUT_KEY key;

    while (st->ConIn->ReadKeyStroke(st->ConIn, &key) != EFI_SUCCESS) {
        // wait for a single key event (index not needed)
        UINTN index;
        st->BootServices->WaitForEvent(1, &st->ConIn->WaitForKey, &index);
    }

    return key;
}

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
