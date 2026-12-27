export type ArchiveFormat = "zip" | "tar" | "tgz" | "gz";
export declare const ARCHIVE_FORMATS: ArchiveFormat[];
export declare const FORMAT_EXTENSIONS: Record<ArchiveFormat, string>;
/**
 * A file or directory going into an archive. Directories have no data and their path ends with a slash.
 */
export interface ArchiveInput {
    path: string;
    data: Uint8Array | null;
    modified?: Date;
}
/**
 * A file or directory found in an archive. Its data is only decompressed when read, so listing a large archive stays cheap.
 */
export interface ArchiveEntry {
    path: string;
    is_dir: boolean;
    size: number;
    compressed_size: number;
    modified: Date;
    method: string;
    read(): Promise<Uint8Array>;
}
export interface WrittenEntry {
    path: string;
    size: number;
    compressed_size: number;
    method: string;
}
export interface ZipWriteOptions {
    store_only: boolean;
}
export declare class ArchiveError extends Error {
    constructor(message: string);
}
export declare const crc32: (data: Uint8Array) => number;
/**
 * Works out an archive's format from its first bytes. A gzip holding a tar is reported as tgz.
 */
export declare const detect_format: (data: Uint8Array) => Promise<ArchiveFormat | null>;
/**
 * Picks a format from a file name's extension.
 */
export declare const format_from_name: (name: string) => ArchiveFormat | null;
/**
 * Accepts the names people tend to type for each format.
 */
export declare const parse_format_name: (name: string) => ArchiveFormat | null;
export declare const write_zip: (inputs: ArchiveInput[], options: ZipWriteOptions) => Promise<{
    archive: Uint8Array;
    written: WrittenEntry[];
}>;
export declare const read_zip: (data: Uint8Array) => ArchiveEntry[];
export declare const write_tar: (inputs: ArchiveInput[]) => {
    archive: Uint8Array;
    written: WrittenEntry[];
};
export declare const read_tar: (data: Uint8Array) => ArchiveEntry[];
/**
 * Gzips data, storing the original file name in the header so gunzipping can restore it.
 */
export declare const write_gzip: (data: Uint8Array, name: string | null, modified?: Date) => Promise<Uint8Array>;
/**
 * Reads the original file name and modified time from a gzip header, if it has them.
 */
export declare const read_gzip_header: (data: Uint8Array) => {
    name: string | null;
    modified: Date | null;
};
export declare const read_gzip: (data: Uint8Array) => Promise<Uint8Array>;
/**
 * Builds an archive of the given format. Gzip only holds a single file.
 */
export declare const write_archive: (format: ArchiveFormat, inputs: ArchiveInput[], options: ZipWriteOptions) => Promise<{
    archive: Uint8Array;
    written: WrittenEntry[];
}>;
/**
 * Lists the entries of an archive of the given format.
 * @param fallback_name Name for a gzip's single file when its header doesn't store one.
 */
export declare const read_archive: (format: ArchiveFormat, data: Uint8Array, fallback_name: string) => Promise<ArchiveEntry[]>;
/**
 * Turns a shell style glob (* and ?) into a regex matching the whole string.
 */
export declare const glob_to_regex: (pattern: string) => RegExp;
/**
 * Whether a path in an archive matches a pattern, by its full path or its file name.
 */
export declare const matches_any: (path: string, patterns: RegExp[]) => boolean;
/**
 * Splits an archive path into safe parts to extract to. Returns null for paths that would escape the destination (.. or absolute).
 */
export declare const safe_path_parts: (path: string) => string[] | null;
export declare const format_size: (bytes: number) => string;
/**
 * How much smaller the compressed size is, as zip reports it.
 */
export declare const savings_percent: (size: number, compressed_size: number) => number;
