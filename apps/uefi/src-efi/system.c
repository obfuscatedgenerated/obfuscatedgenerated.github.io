#include "system.h"
#include <malloc.h>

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

static uint64_t clock_started_at;
static uint64_t clock_ticks_per_ms;

void start_clock(void) {
    clock_started_at = __builtin_ia32_rdtsc();
    st->BootServices->Stall(50000);
    clock_ticks_per_ms = (__builtin_ia32_rdtsc() - clock_started_at) / 50;
}

double clock_ms(void) {
    return (double)(__builtin_ia32_rdtsc() - clock_started_at) / (double)clock_ticks_per_ms;
}

void use_largest_text_mode(void) {
    UINTN best_mode = st->ConOut->Mode->Mode;
    UINTN best_area = 0;

    for (UINTN mode = 0; mode < (UINTN)st->ConOut->Mode->MaxMode; mode++) {
        UINTN cols, rows;

        // the numbering can have gaps, so some of these fail
        if (st->ConOut->QueryMode(st->ConOut, mode, &cols, &rows) != EFI_SUCCESS) {
            continue;
        }

        if (cols * rows > best_area) {
            best_area = cols * rows;
            best_mode = mode;
        }
    }

    st->ConOut->SetMode(st->ConOut, best_mode);
}

uint64_t get_free_memory(void) {
    UINTN map_size = 0, map_key, descriptor_size;
    UINT32 descriptor_version;

    // the first call only finds out how big the map is
    st->BootServices->GetMemoryMap(&map_size, NULL, &map_key, &descriptor_size, &descriptor_version);

    // allocating room for the map can add to it
    map_size += descriptor_size * 4;
    char *map = malloc(map_size);

    if (map == NULL) {
        return 0;
    }

    uint64_t free_bytes = 0;

    if (st->BootServices->GetMemoryMap(&map_size, (EFI_MEMORY_DESCRIPTOR *)map, &map_key, &descriptor_size, &descriptor_version) == EFI_SUCCESS) {
        for (UINTN offset = 0; offset < map_size; offset += descriptor_size) {
            EFI_MEMORY_DESCRIPTOR *descriptor = (EFI_MEMORY_DESCRIPTOR *)(map + offset);

            if (descriptor->Type == EfiConventionalMemory) {
                free_bytes += descriptor->NumberOfPages * 4096;
            }
        }
    }

    free(map);
    return free_bytes;
}
