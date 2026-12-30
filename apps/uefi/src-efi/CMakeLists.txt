cmake_minimum_required(VERSION 3.20)
project(ollieos_uefi C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_LIBRARIES "")

include(FetchContent)
FetchContent_Declare(gnu_efi
    GIT_REPOSITORY https://github.com/ncroxon/gnu-efi.git
    GIT_TAG 4.0.4
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(gnu_efi)

add_executable(ollieos main.c)

target_include_directories(ollieos PRIVATE ${gnu_efi_SOURCE_DIR}/inc)

target_compile_options(ollieos PRIVATE -ffreestanding -fno-stack-protector)
target_link_options(ollieos PRIVATE -nostdlib -Wl,--subsystem,10 -Wl,-e,efi_main)

set_target_properties(ollieos PROPERTIES
    OUTPUT_NAME BOOTX64
    SUFFIX .EFI
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../esp/EFI/BOOT
)
