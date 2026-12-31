#pragma once

#include <stddef.h>
#include <malloc.h>

_Noreturn void abort(void);
int abs(int value);
double strtod(const char *string, char **end);

#define alloca(size) __builtin_alloca(size)
