#include <stdlib.h>
#include <system.h>

void abort(void) {
    print_ascii("aborted");
    for(;;) {}
}
