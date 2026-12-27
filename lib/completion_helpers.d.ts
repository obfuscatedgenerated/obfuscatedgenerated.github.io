export interface CompletionFileSystem {
    get_cwd(): string;
    absolute(path: string): string;
    join(base_dir: string, ...paths: string[]): string;
    list_dir(path: string): Promise<string[]>;
    dir_exists(path: string): Promise<boolean>;
}
export interface CompletionContext {
    current_partial: string;
    arg_index: number;
    kernel: {
        get_fs(): CompletionFileSystem;
    };
}
export declare const complete_path: (partial: string, fs: CompletionFileSystem, dirs_only?: boolean) => Promise<string[]>;
/**
 * Completes files and directories, as the shell does when a completion returns null. Useful for offering paths alongside other options.
 */
export declare const helper_completion_paths: (data: CompletionContext) => Promise<string[]>;
/**
 * Completes directories only.
 */
export declare const helper_completion_directories: (data: CompletionContext) => Promise<string[]>;
/**
 * Completes from a list of options.
 */
export declare const helper_completion_options: (options: string[]) => (data: CompletionContext) => AsyncGenerator<string>;
/**
 * Completes from a list of options provided for every argument upfront.
 */
export declare const helper_completion_options_ordered: (options: string[][]) => (data: CompletionContext) => AsyncGenerator<string>;
