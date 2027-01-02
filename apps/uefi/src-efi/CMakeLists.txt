cmake_minimum_required(VERSION 3.20)
project(ollieos_uefi C ASM)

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

# fetch openlibm
FetchContent_Declare(openlibm
        GIT_REPOSITORY https://github.com/JuliaMath/openlibm.git
        GIT_TAG v0.8.8
        GIT_SHALLOW TRUE
        SOURCE_SUBDIR none
)
FetchContent_MakeAvailable(openlibm)

# compile openlibm
set(OPENLIBM_FILES
        e_acos e_acosh e_asin e_atan2 e_atanh e_cosh e_exp e_fmod e_hypot
        e_log e_log10 e_log2 e_pow e_rem_pio2 e_sinh e_sqrt
        k_cos k_exp k_rem_pio2 k_sin k_tan
        s_asinh s_atan s_cbrt s_ceil s_cimag s_copysign s_cos s_creal
        s_expm1 s_fabs s_floor s_frexp s_log1p s_lrint s_rint s_round
        s_scalbn s_sin s_tan s_tanh s_trunc
)
list(TRANSFORM OPENLIBM_FILES PREPEND ${openlibm_SOURCE_DIR}/src/)
list(TRANSFORM OPENLIBM_FILES APPEND .c)

add_library(olm STATIC ${OPENLIBM_FILES} ${openlibm_SOURCE_DIR}/amd64/fenv.c)
target_include_directories(olm PRIVATE libc ${openlibm_SOURCE_DIR}/include ${openlibm_SOURCE_DIR}/src)
target_compile_options(olm PRIVATE -O2 -ffreestanding -nostdinc -fno-stack-protector -mno-stack-arg-probe -w)

# compile quickjs, pretending to be wasm to reduce what is compiled in
# use our libc headers and openlibm
add_library(quickjs STATIC
        ${quickjs_ng_SOURCE_DIR}/quickjs.c
        ${quickjs_ng_SOURCE_DIR}/libregexp.c
        ${quickjs_ng_SOURCE_DIR}/libunicode.c
        ${quickjs_ng_SOURCE_DIR}/dtoa.c
)
target_include_directories(quickjs PUBLIC libc ${quickjs_ng_SOURCE_DIR})
target_compile_options(quickjs PRIVATE -O2 -ffreestanding -fno-stack-protector -mno-stack-arg-probe -U_WIN32)
target_compile_options(quickjs PUBLIC -nostdinc)
target_compile_definitions(quickjs PRIVATE __wasi__)
target_link_libraries(quickjs PRIVATE olm)

# use our libc port
file(GLOB LIBC_SOURCES CONFIGURE_DEPENDS libc/*.c)

add_executable(ollieos main.c system.c js_api.c js_runtime.c disk.c os_bundle.S ${LIBC_SOURCES})

target_include_directories(ollieos PRIVATE . ${gnu_efi_SOURCE_DIR}/inc ${nanoprintf_SOURCE_DIR})
target_link_libraries(ollieos PRIVATE quickjs)

# :void:
target_compile_options(ollieos PRIVATE -O2 -fno-tree-loop-distribute-patterns -ffreestanding -fno-stack-protector)
target_link_options(ollieos PRIVATE -nostdlib -Wl,--subsystem,10 -Wl,-e,efi_main)

set_target_properties(ollieos PROPERTIES
    OUTPUT_NAME BOOTX64
    SUFFIX .EFI
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../esp/EFI/BOOT
)

# inline js bundle into efi executable when it changes
set(OS_BUNDLE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../dist)

set_source_files_properties(os_bundle.S PROPERTIES
        INCLUDE_DIRECTORIES ${OS_BUNDLE_DIR}
        OBJECT_DEPENDS ${OS_BUNDLE_DIR}/ollieos.js
)
