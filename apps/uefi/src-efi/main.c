#include <efi.h>
//#include <quickjs.h>

#include "system.h"
#include <assert.h>
#include <malloc.h>
#include <stdint.h>
#include <string.h>
#include <stdio.h>

static void test_libc(void) {
    char *block = malloc(6);
    assert(block != NULL);
    assert(malloc_usable_size(block) == 6);

    memcpy(block, "hello", 6);
    assert(strcmp(block, "hello") == 0);

    block = realloc(block, 1000);
    assert(block != NULL);
    assert(malloc_usable_size(block) == 1000);
    assert(strcmp(block, "hello") == 0);

    block = realloc(block, 3);
    assert(block != NULL);
    assert(memcmp(block, "hel", 3) == 0);
    free(block);

    unsigned char *zeroed = calloc(10, 10);
    assert(zeroed != NULL);
    for (size_t index = 0; index < 100; index++) {
        assert(zeroed[index] == 0);
    }
    free(zeroed);

    free(NULL);
    assert(malloc(SIZE_MAX) == NULL);
    assert(calloc(SIZE_MAX, 2) == NULL);

    char forwards[] = "abcdef";
    memmove(forwards + 2, forwards, 4);
    assert(strcmp(forwards, "ababcd") == 0);

    char backwards[] = "abcdef";
    memmove(backwards, backwards + 2, 4);
    assert(strcmp(backwards, "cdefef") == 0);

    const char *text = "hello";
    assert(strlen(text) == 5);
    assert(strcmp("foo", "foobar") < 0);
    assert(memchr(text, 'l', 5) == text + 2);
    assert(memchr(text, 'z', 5) == NULL);
    assert(strchr(text, 'l') == text + 2);
    assert(strchr(text, 'z') == NULL);
    assert(strchr(text, '\0') == text + 5);
    assert(strrchr(text, 'l') == text + 3);
    assert(strrchr(text, '\0') == text + 5);
    assert(strstr(text, "llo") == text + 2);
    assert(strstr(text, "lob") == NULL);
    assert(strstr(text, "") == text);


    printf("%s %d %.2f\n", "hi", 42, 3.14159);
    print(L"libc ok\r\n");
}

EFI_STATUS EFIAPI efi_main(EFI_HANDLE image, EFI_SYSTEM_TABLE *system_table) {
    st = system_table;

    st->ConOut->ClearScreen(st->ConOut);
    print(L"Bello\r\n");

    st->BootServices->SetWatchdogTimer(0, 0, 0, NULL);

    test_libc();

    //JSRuntime *runtime = JS_NewRuntime();
    //print(runtime ? L"QuickJS started\r\n" : L"QuickJS failed\r\n");

    for (;;) {
        EFI_INPUT_KEY key = read_key();
        CHAR16 str[2] = {key.UnicodeChar, 0};

        // enter recieved as \r, treat as \r\n here only
        print(key.UnicodeChar == L'\r' ? L"\r\n" : str);
    }
}
