#include <assert.h>
#include <stdlib.h>
#include <stdio.h>

void assert_failed(const char *condition, const char *file, int line) {
    printf("Assertion failed: %s in %s on line %d\n", condition, file, line);
    abort();
}
