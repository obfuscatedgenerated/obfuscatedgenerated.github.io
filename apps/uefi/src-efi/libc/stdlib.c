#include <stdlib.h>
#include <system.h>
#include <dtoa.h>

void abort(void) {
    print_ascii("aborted");
    for(;;) {}
}

int abs(int value) {
    return value < 0 ? -value : value;
}

double strtod(const char *string, char **end) {
    JSATODTempMem temp_mem;
    const char *next;
    double value = js_atod(string, &next, 10, 0, &temp_mem);

    if (end != NULL) {
        *end = (char *)next;
    }

    return value;
}
