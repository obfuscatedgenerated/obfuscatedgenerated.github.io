#pragma once

#include <efi.h>
#include <stddef.h>

EFI_STATUS open_boot_disk(EFI_HANDLE image);

EFI_STATUS disk_read_file(const CHAR16 *path, OUT void **data, size_t *size);
EFI_STATUS disk_write_file(const CHAR16 *path, IN const void *data, size_t size);
EFI_STATUS disk_delete(const CHAR16 *path);
EFI_STATUS disk_make_dir(const CHAR16 *path);

// list_dir walks entries one at a time and invokes a callback
typedef void disk_entry_callback(const CHAR16 *name, int is_dir, void *context);
EFI_STATUS disk_list_dir(const CHAR16 *path, disk_entry_callback *callback, void *context);

EFI_STATUS disk_get_info(const CHAR16 *path, int *is_dir, size_t *size);
