#include <system.h>

EFI_SYSTEM_TABLE *st;

void print(CHAR16 *string) {
    st->ConOut->OutputString(st->ConOut, string);
}

void print_ascii(const char *string) {
    for (; *string; string++) {
        if (*string == '\n') {
            print(L"\r\n");
            continue;
        }

        CHAR16 character[2] = {(unsigned char)*string, 0};
        print(character);
    }
}

EFI_INPUT_KEY read_key(void) {
    EFI_INPUT_KEY key;

    while (st->ConIn->ReadKeyStroke(st->ConIn, &key) != EFI_SUCCESS) {
        // wait for a single key event (index not needed)
        UINTN index;
        st->BootServices->WaitForEvent(1, &st->ConIn->WaitForKey, &index);
    }

    return key;
}
