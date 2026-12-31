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

#define SERIAL_PORT 0x3F8

static void port_write(unsigned short port, unsigned char value) {
    __asm__ volatile("outb %0, %1" : : "a"(value), "Nd"(port));
}

static unsigned char port_read(unsigned short port) {
    unsigned char value;
    __asm__ volatile("inb %1, %0" : "=a"(value) : "Nd"(port));
    return value;
}

void serial_print(const char *string) {
    for (; *string; string++) {
        while (!(port_read(SERIAL_PORT + 5) & 0x20)) {}
        port_write(SERIAL_PORT, *string);
    }
}
