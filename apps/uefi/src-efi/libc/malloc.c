#include <malloc.h>
#include <string.h>
#include "system.h"

void *malloc(size_t size) {
    if (size > SIZE_MAX - 16) {
        return NULL;
    }

    void *allocated;
    EFI_STATUS status = st->BootServices->AllocatePool(EfiLoaderData, size + 16, &allocated);

    if (status != EFI_SUCCESS) {
        return NULL;
    }

    // we used the first 16 bytes for size, so step forward
    size_t *header = allocated;
    *header = size;
    return (char *)allocated + 16;
}

size_t malloc_usable_size(void *block) {
    if (block == NULL) {
        return 0;
    }

    // step back into size and read
    size_t *header = (size_t *)((char *)block - 16);
    size_t size = *header;

    return size;
}

void free(void *block) {
    if (block == NULL) {
        return;
    }

    // step back to include header and free it all
    size_t *allocated = (size_t *)((char *)block - 16);
    st->BootServices->FreePool(allocated);
}

void *calloc(size_t count, size_t size) {
    if (size != 0 && count > SIZE_MAX / size) {
        return NULL;
    }

    void *block = malloc(count * size);

    if (block == NULL) {
        return NULL;
    }

    memset(block, 0, count * size);
    return block;
}

void *realloc(void *block, size_t size) {
    if (block == NULL) {
        return malloc(size);
    }

    void *new_block = malloc(size);

    if (new_block == NULL) {
        return NULL;
    }

    size_t old_size = malloc_usable_size(block);
    memcpy(new_block, block, old_size < size ? old_size : size);

    free(block);
    return new_block;
}
