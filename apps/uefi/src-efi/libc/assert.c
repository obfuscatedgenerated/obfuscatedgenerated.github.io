#include <assert.h>
#include <stdlib.h>
#include <system.h>

void assert_failed(const char *condition, const char *file, int line) {
    print_ascii("Assertion failed: ");
    print_ascii(condition);
    print_ascii(" in ");
    print_ascii(file);
    print_ascii(" on line ");

    char buf[12];
    print_ascii(int_to_string(line, buf));

    print_ascii("\n");

    abort();
}
