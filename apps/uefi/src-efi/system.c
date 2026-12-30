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

char *int_to_string(int value, char buffer[12]) {
    char *cursor = buffer + 11;
    unsigned int remaining = value < 0 ? 0u - (unsigned int)value : (unsigned int)value;

    *cursor = '\0';

    do {
        *--cursor = '0' + remaining % 10;
        remaining /= 10;
    } while (remaining > 0);

    if (value < 0) {
        *--cursor = '-';
    }

    return cursor;
}
