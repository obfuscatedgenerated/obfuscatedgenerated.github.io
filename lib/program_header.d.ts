/**
 * Reads the metadata header at the top of a program's code. Null if it has none, or it isn't valid.
 */
export declare const parse_header: (code: string) => Record<string, unknown> | null;
/**
 * Writes metadata as a header, to go at the top of a program's code.
 */
export declare const create_header: (metadata: object) => string;
