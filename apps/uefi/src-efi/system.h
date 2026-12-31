#pragma once

#include <efi.h>

extern EFI_SYSTEM_TABLE *st;

void print(CHAR16 *string);
void print_ascii(const char *string);
void open_keyboard(void);
EFI_EVENT get_key_event(void);
int read_key(EFI_INPUT_KEY *key);
void serial_print(const char *string);
void start_clock(void);
double clock_ms(void);
void use_largest_text_mode(void);
uint64_t get_free_memory(void);
