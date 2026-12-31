#include <string.h>

void *memcpy(void *restrict dest, const void *restrict src, size_t size) {
    unsigned char *dest_bytes = dest;
    const unsigned char *src_bytes = src;

    for (size_t i = 0; i < size; i++) {
        dest_bytes[i] = src_bytes[i];
    }

    return dest;
}

void *memset(void *dest, int value, size_t size) {
    unsigned char *dest_bytes = dest;

    for (size_t i = 0; i < size; i++) {
        dest_bytes[i] = (unsigned char)value;
    }

    return dest;
}

void *memmove(void *dest, const void *src, size_t size) {
    unsigned char *dest_bytes = dest;
    const unsigned char *src_bytes = src;

    if (dest_bytes < src_bytes) {
        for (size_t i = 0; i < size; i++) {
            dest_bytes[i] = src_bytes[i];
        }
    } else {
        for (size_t i = size; i > 0; i--) {
            dest_bytes[i - 1] = src_bytes[i - 1];
        }
    }

    return dest;
}

int memcmp(const void *left, const void *right, size_t size) {
    const unsigned char *left_bytes = left;
    const unsigned char *right_bytes = right;

    for (size_t i = 0; i < size; i++) {
        if (left_bytes[i] != right_bytes[i]) {
            return left_bytes[i] - right_bytes[i];
        }
    }

    return 0;
}

void *memchr(const void *block, int value, size_t size) {
    const unsigned char *block_bytes = block;

    for (size_t i = 0; i < size; i++) {
        if (block_bytes[i] == (unsigned char)value) {
            return (void *)(block_bytes + i);
        }
    }

    return NULL;
}

size_t strlen(const char *string) {
    size_t i = 0;
    while (string[i] != '\0') {
        i++;
    }

    return i;
}

int strcmp(const char *left, const char *right) {
    while (*left != '\0' && *left == *right) {
        left++;
        right++;
    }

    return (unsigned char)*left - (unsigned char)*right;
}

char *strchr(const char *string, int character) {
    size_t i = 0;
    do {
        if (string[i] == (char)character) {
            return (char *)string + i;
        }
    } while (string[i++] != '\0');

    return NULL;
}


char *strrchr(const char *string, int character) {
    const char *match = NULL;
    size_t i = 0;

    do {
        if (string[i] == (char)character) {
            match = string + i;
        }
    } while (string[i++] != '\0');

    return (char *)match;
}

char *strstr(const char *string, const char *search) {
    size_t search_len = strlen(search);
    if (search_len == 0) {
        return (char *)string;
    }

    for (; *string != '\0'; string++) {
        size_t matched = 0;

        while (matched < search_len && string[matched] == search[matched]) {
            matched++;
        }

        if (matched == search_len) {
            return (char *)string;
        }
    }

    return NULL;
}
