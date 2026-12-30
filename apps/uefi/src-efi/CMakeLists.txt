cmake_minimum_required(VERSION 3.20)
project(ollieos_uefi C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_LIBRARIES "")

include(FetchContent)

# fetch efi headers
FetchContent_Declare(gnu_efi
    GIT_REPOSITORY https://github.com/ncroxon/gnu-efi.git
    GIT_TAG 4.0.4
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(gnu_efi)

# fetch quickjs
FetchContent_Declare(quickjs_ng
        GIT_REPOSITORY https://github.com/quickjs-ng/quickjs.git
        GIT_TAG v0.19.0
        GIT_SHALLOW TRUE
        SOURCE_SUBDIR none
)
FetchContent_MakeAvailable(quickjs_ng)

# fetch nanoprintf
FetchContent_Declare(nanoprintf
        GIT_REPOSITORY https://github.com/charlesnicholson/nanoprintf.git
        GIT_TAG v0.9.0
        GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(nanoprintf)

# compile quickjs, pretending to be wasm to reduce what is compiled in
# use our libc headers
add_library(quickjs STATIC
        ${quickjs_ng_SOURCE_DIR}/quickjs.c
        ${quickjs_ng_SOURCE_DIR}/libregexp.c
        ${quickjs_ng_SOURCE_DIR}/libunicode.c
        ${quickjs_ng_SOURCE_DIR}/dtoa.c
)
target_include_directories(quickjs PUBLIC libc ${quickjs_ng_SOURCE_DIR})
target_compile_options(quickjs PRIVATE -ffreestanding -fno-stack-protector -mno-stack-arg-probe -U_WIN32)
target_compile_options(quickjs PUBLIC -nostdinc)
target_compile_definitions(quickjs PRIVATE __wasi__)

# use our libc port
file(GLOB LIBC_SOURCES CONFIGURE_DEPENDS libc/*.c)

add_executable(ollieos main.c system.c ${LIBC_SOURCES})

target_include_directories(ollieos PRIVATE . ${gnu_efi_SOURCE_DIR}/inc ${nanoprintf_SOURCE_DIR})
target_link_libraries(ollieos PRIVATE quickjs)

# :void:
target_compile_options(ollieos PRIVATE -ffreestanding -fno-stack-protector)
target_link_options(ollieos PRIVATE -nostdlib -Wl,--subsystem,10 -Wl,-e,efi_main)

set_target_properties(ollieos PROPERTIES
    OUTPUT_NAME BOOTX64
    SUFFIX .EFI
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../esp/EFI/BOOT
)
