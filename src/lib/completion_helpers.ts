// standins for completiondata and userspacefilesystem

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
    kernel: { get_fs(): CompletionFileSystem };
}


// directories end in a slash, which is how the shell tells them from files
export const complete_path = async (partial: string, fs: CompletionFileSystem, dirs_only = false): Promise<string[]> => {
    const split_at = partial.lastIndexOf("/") + 1;
    const typed_dir = partial.slice(0, split_at);
    const prefix = partial.slice(split_at);

    // absolute("") is the root, not the current directory
    const dir = typed_dir === "" ? fs.get_cwd() : fs.absolute(typed_dir);

    let names: string[];
    try {
        names = await fs.list_dir(dir);
    } catch {
        // missing, protected, or not a directory
        return [];
    }

    const show_hidden = prefix.startsWith(".");
    const matches = names.filter((name) => name.startsWith(prefix) && (show_hidden || !name.startsWith(".")));

    const are_dirs = await Promise.all(matches.map((name) => fs.dir_exists(fs.join(dir, name))));

    return matches
        .map((name, match_index) => typed_dir + name + (are_dirs[match_index] ? "/" : ""))
        .filter((path) => !dirs_only || path.endsWith("/"));
};

/**
 * Completes files and directories, as the shell does when a completion returns null. Useful for offering paths alongside other options.
 */
export const helper_completion_paths = (data: CompletionContext): Promise<string[]> => complete_path(data.current_partial, data.kernel.get_fs());

/**
 * Completes directories only.
 */
export const helper_completion_directories = (data: CompletionContext): Promise<string[]> =>
    complete_path(data.current_partial, data.kernel.get_fs(), true);

/**
 * Completes from a list of options.
 */
export const helper_completion_options = (options: string[]) => {
    return async function* (data: CompletionContext): AsyncGenerator<string> {
        const {current_partial} = data;
        for (const option of options) {
            if (option.startsWith(current_partial)) {
                yield option;
            }
        }
    };
}

/**
 * Completes from a list of options provided for every argument upfront.
 */
export const helper_completion_options_ordered = (options: string[][]) => {
    return async function* (data: CompletionContext): AsyncGenerator<string> {
        const {current_partial, arg_index} = data;
        const options_at_index = options[arg_index] || [];
        for (const option of options_at_index) {
            if (option.startsWith(current_partial)) {
                yield option;
            }
        }
    };
}
