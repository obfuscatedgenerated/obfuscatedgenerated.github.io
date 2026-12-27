/**
 * @group Archives
 * @groupDescription Reading and writing zip, tar, tar.gz and gzip files. Import from `ollieos/lib/archive`. When extracting, pass each entry's path through {@link safe_path_parts} first, so an archive can't write outside the folder you chose.
 */
export {
    ArchiveError,
    detect_format,
    format_from_name,
    read_archive,
    safe_path_parts,
    write_archive,
    type ArchiveEntry,
    type ArchiveFormat,
    type ArchiveInput,
    type WrittenEntry,
    type ZipWriteOptions,
} from "@ollieos/lib/archive";
