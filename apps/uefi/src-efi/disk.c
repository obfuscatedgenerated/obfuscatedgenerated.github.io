#include "disk.h"
#include "system.h"

#include <malloc.h>
#include <string.h>

static EFI_FILE_PROTOCOL *root;

#define BASE_DIR L"\\ollieos"
#define BASE_DIR_LENGTH (sizeof(BASE_DIR) / sizeof(CHAR16) - 1)

EFI_STATUS open_boot_disk(EFI_HANDLE image) {
    EFI_GUID loaded_image_guid = EFI_LOADED_IMAGE_PROTOCOL_GUID;
    EFI_GUID file_system_guid = EFI_SIMPLE_FILE_SYSTEM_PROTOCOL_GUID;

    // ask our program which device it was loaded from
    EFI_LOADED_IMAGE_PROTOCOL *loaded_image;
    EFI_STATUS status = st->BootServices->HandleProtocol(image, &loaded_image_guid, (void **)&loaded_image);

    if (status != EFI_SUCCESS) {
        return status;
    }

    // ask that device for its files
    EFI_SIMPLE_FILE_SYSTEM_PROTOCOL *file_system;
    status = st->BootServices->HandleProtocol(loaded_image->DeviceHandle, &file_system_guid, (void **)&file_system);

    if (status != EFI_SUCCESS) {
        return status;
    }

    status = file_system->OpenVolume(file_system, &root);

    if (status != EFI_SUCCESS) {
        return status;
    }

    // make root if doesn't already exist
    return disk_make_dir(L"/");
}


// turns a path from js into one inside the ollieos folder. returns NULL if it isn't allowed, otherwise needs freeing
static CHAR16 *to_disk_path(const CHAR16 *path) {
    size_t length = 0;
    while (path[length] != 0) {
        length++;
    }

    // room for the folder, the path, a separator if it didn't start with one, and the 0 on the end
    CHAR16 *result = malloc((BASE_DIR_LENGTH + length + 2) * sizeof(CHAR16));

    if (result == NULL) {
        return NULL;
    }

    memcpy(result, BASE_DIR, BASE_DIR_LENGTH * sizeof(CHAR16));
    size_t end = BASE_DIR_LENGTH;
    size_t start = 0;

    while (start < length) {
        size_t part_length = 0;
        int only_dots = 1;

        while (start + part_length < length && path[start + part_length] != L'/') {
            CHAR16 character = path[start + part_length];

            if (character == L'\\') {
                free(result);
                return NULL;
            }

            // fat ignores spaces on the ends, so ".. " would count as ".."
            if (character != L'.' && character != L' ') {
                only_dots = 0;
            }

            part_length++;
        }

        int is_current_dir = part_length == 1 && path[start] == L'.';

        if (part_length > 0 && !is_current_dir) {
            if (only_dots) {
                free(result);
                return NULL;
            }

            result[end++] = L'\\';
            memcpy(result + end, path + start, part_length * sizeof(CHAR16));
            end += part_length;
        }

        start += part_length + 1;
    }

    result[end] = 0;
    return result;
}

EFI_STATUS disk_read_file(const CHAR16 *path, OUT void **data, size_t *size) {
    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    EFI_FILE_PROTOCOL *file;
    EFI_STATUS status = root->Open(root, &file, disk_path, EFI_FILE_MODE_READ, 0);
    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    // get file size by jumping to the end
    UINT64 file_size;
    file->SetPosition(file, 0xFFFFFFFFFFFFFFFF);
    file->GetPosition(file, &file_size);
    file->SetPosition(file, 0);

    // then allocate a buffer of that size
    void *buffer = malloc(file_size);

    if (buffer == NULL) {
        file->Close(file);
        return EFI_OUT_OF_RESOURCES;
    }

    UINTN read_size = file_size;
    status = file->Read(file, &read_size, buffer);
    file->Close(file);

    if (status != EFI_SUCCESS) {
        free(buffer);
        return status;
    }

    *data = buffer;
    *size = read_size;
    return EFI_SUCCESS;
}

EFI_STATUS disk_write_file(const CHAR16 *path, IN const void *data, size_t size) {
    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    UINT64 mode = EFI_FILE_MODE_READ | EFI_FILE_MODE_WRITE | EFI_FILE_MODE_CREATE;

    EFI_FILE_PROTOCOL *file;
    EFI_STATUS status = root->Open(root, &file, disk_path, mode, 0);

    // start from an empty file, as writing doesn't shorten an old one
    if (status == EFI_SUCCESS) {
        file->Delete(file);
        status = root->Open(root, &file, disk_path, mode, 0);
    }

    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    UINTN written = size;
    status = file->Write(file, &written, (void *)data);

    EFI_STATUS close_status = file->Close(file);
    return status != EFI_SUCCESS ? status : close_status;
}

EFI_STATUS disk_delete(const CHAR16 *path) {
    if (root == NULL) {
        return EFI_NOT_READY;
    }

    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    // never delete the base folder
    if (disk_path[BASE_DIR_LENGTH] == 0) {
        free(disk_path);
        return EFI_ACCESS_DENIED;
    }

    EFI_FILE_PROTOCOL *file;
    EFI_STATUS status = root->Open(root, &file, disk_path, EFI_FILE_MODE_READ | EFI_FILE_MODE_WRITE, 0);
    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    return file->Delete(file);
}

EFI_STATUS disk_make_dir(const CHAR16 *path) {
    if (root == NULL) {
        return EFI_NOT_READY;
    }

    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    EFI_FILE_PROTOCOL *dir;
    UINT64 mode = EFI_FILE_MODE_READ | EFI_FILE_MODE_WRITE | EFI_FILE_MODE_CREATE;
    EFI_STATUS status = root->Open(root, &dir, disk_path, mode, EFI_FILE_DIRECTORY);
    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    return dir->Close(dir);
}

// a file's info has its name on the end, which can be up to 255 characters
#define FILE_INFO_SIZE (sizeof(EFI_FILE_INFO) + 256 * sizeof(CHAR16))

EFI_STATUS disk_list_dir(const CHAR16 *path, disk_entry_callback *callback, void *context) {
    if (root == NULL) {
        return EFI_NOT_READY;
    }

    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    EFI_FILE_PROTOCOL *dir;
    EFI_STATUS status = root->Open(root, &dir, disk_path, EFI_FILE_MODE_READ, 0);
    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    EFI_FILE_INFO *info = malloc(FILE_INFO_SIZE);

    if (info == NULL) {
        dir->Close(dir);
        return EFI_OUT_OF_RESOURCES;
    }

    // reading a normal file would give its contents instead of entries
    EFI_GUID file_info_guid = EFI_FILE_INFO_ID;
    UINTN info_size = FILE_INFO_SIZE;
    status = dir->GetInfo(dir, &file_info_guid, &info_size, info);

    if (status == EFI_SUCCESS && !(info->Attribute & EFI_FILE_DIRECTORY)) {
        status = EFI_INVALID_PARAMETER;
    }

    while (status == EFI_SUCCESS) {
        // each read gives the next entry, and nothing once they've all been read
        info_size = FILE_INFO_SIZE;
        status = dir->Read(dir, &info_size, info);

        if (status != EFI_SUCCESS || info_size == 0) {
            break;
        }

        const CHAR16 *name = info->FileName;
        int is_self = name[0] == L'.' && name[1] == 0;
        int is_parent = name[0] == L'.' && name[1] == L'.' && name[2] == 0;

        if (!is_self && !is_parent) {
            callback(name, (info->Attribute & EFI_FILE_DIRECTORY) != 0, context);
        }
    }

    free(info);
    dir->Close(dir);
    return status;
}

EFI_STATUS disk_get_info(const CHAR16 *path, int *is_dir, size_t *size) {
    if (root == NULL) {
        return EFI_NOT_READY;
    }

    CHAR16 *disk_path = to_disk_path(path);

    if (disk_path == NULL) {
        return EFI_INVALID_PARAMETER;
    }

    EFI_FILE_PROTOCOL *file;
    EFI_STATUS status = root->Open(root, &file, disk_path, EFI_FILE_MODE_READ, 0);
    free(disk_path);

    if (status != EFI_SUCCESS) {
        return status;
    }

    EFI_FILE_INFO *info = malloc(FILE_INFO_SIZE);

    if (info == NULL) {
        file->Close(file);
        return EFI_OUT_OF_RESOURCES;
    }

    EFI_GUID file_info_guid = EFI_FILE_INFO_ID;
    UINTN info_size = FILE_INFO_SIZE;
    status = file->GetInfo(file, &file_info_guid, &info_size, info);

    if (status == EFI_SUCCESS) {
        *is_dir = (info->Attribute & EFI_FILE_DIRECTORY) != 0;
        *size = info->FileSize;
    }

    free(info);
    file->Close(file);
    return status;
}
