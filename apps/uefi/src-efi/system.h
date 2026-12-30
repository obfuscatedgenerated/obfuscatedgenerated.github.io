#pragma once

#include <efi.h>

extern EFI_SYSTEM_TABLE *st;

void print(CHAR16 *string);
void print_ascii(const char *string);
EFI_INPUT_KEY read_key(void);
char *int_to_string(int value, char buffer[12]);
