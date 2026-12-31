#include <unistd.h>
#include <stdint.h>
#include <sys/time.h>

static uint64_t state;

// xorshift64
int getentropy(void *buffer, size_t size) {
    if (state == 0) {
        struct timeval time;
        gettimeofday(&time, NULL);

        state = (time.tv_sec * 1000000) + time.tv_usec + 1;
    }

    unsigned char *bytes = buffer;

    for (size_t index = 0; index < size; index++) {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;

        bytes[index] = (unsigned char)state;
    }

    return 0;
}
