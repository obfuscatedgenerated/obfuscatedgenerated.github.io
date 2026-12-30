cmake_minimum_required(VERSION 3.20)
project(ollieos_uefi C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_LIBRARIES "")

add_executable(ollieos main.c)

target_compile_options(ollieos PRIVATE -ffreestanding -fno-stack-protector)
target_link_options(ollieos PRIVATE -nostdlib -Wl,--subsystem,10 -Wl,-e,efi_main)

set_target_properties(ollieos PROPERTIES
    OUTPUT_NAME BOOTX64
    SUFFIX .EFI
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../esp/EFI/BOOT
)
