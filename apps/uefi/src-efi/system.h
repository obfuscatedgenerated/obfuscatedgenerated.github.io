#pragma once

#include <efi.h>

extern EFI_SYSTEM_TABLE *st;

void print(CHAR16 *string);
void print_ascii(const char *string);
EFI_INPUT_KEY read_key(void);
void serial_print(const char *string);
void start_clock(void);
double clock_ms(void);
void use_largest_text_mode(void);
uint64_t get_free_memory(void);
