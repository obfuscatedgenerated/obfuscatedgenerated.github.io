#define NANOPRINTF_IMPLEMENTATION
#define NANOPRINTF_USE_FIELD_WIDTH_FORMAT_SPECIFIERS 1
#define NANOPRINTF_USE_PRECISION_FORMAT_SPECIFIERS 1
#define NANOPRINTF_USE_LARGE_FORMAT_SPECIFIERS 1
#define NANOPRINTF_USE_SMALL_FORMAT_SPECIFIERS 1
#define NANOPRINTF_USE_BINARY_FORMAT_SPECIFIERS 0
#define NANOPRINTF_USE_WRITEBACK_FORMAT_SPECIFIERS 0
#define NANOPRINTF_USE_FLOAT_FORMAT_SPECIFIERS 1
#define NANOPRINTF_USE_FLOAT_SHORTEST_FORMAT_SPECIFIER 1

#include <nanoprintf.h>
#include <stdio.h>

#include "system.h"

FILE *stdout;
FILE *stderr;

static void print_character(int character, void *context) {
    char text[2] = {(char)character, '\0'};
    print_ascii(text);
}

int vsnprintf(char *buffer, size_t size, const char *format, va_list args) {
    return npf_vsnprintf(buffer, size, format, args);
}

int snprintf(char *buffer, size_t size, const char *format, ...) {
    va_list args;
    va_start(args, format);
    int length = vsnprintf(buffer, size, format, args);
    va_end(args);

    return length;
}

int vfprintf(FILE *file, const char *format, va_list args) {
    return npf_vpprintf(print_character, NULL, format, args);
}

int fprintf(FILE *file, const char *format, ...) {
    va_list args;
    va_start(args, format);
    int length = vfprintf(file, format, args);
    va_end(args);

    return length;
}

int printf(const char *format, ...) {
    va_list args;
    va_start(args, format);
    int length = vfprintf(stdout, format, args);
    va_end(args);

    return length;
}

int putchar(int character) {
    print_character(character, NULL);
    return (unsigned char)character;
}
