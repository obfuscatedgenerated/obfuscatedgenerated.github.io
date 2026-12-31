import {ProcessContext} from "./processes";
import {finalise_userspace_proxy, mirror_source, MirrorSource, notify_mirror_change, type sync_members} from "./rpc";
import {absolute_from_source, absolute_path as resolve_absolute_path, join_path} from "@ollieos/lib/path";

/**
 * Error thrown when a path is not found.
 *
 * @group Userspace
 * @category Filesystem
 */
export class PathNotFoundError extends Error {
    constructor(path: string) {
        super(`Path not found: ${path}`);
    }
}

/**
 * Error thrown when attempting to delete a non-empty directory without recursive flag.
 *
 * @group Userspace
 * @category Filesystem
 */
export class NonRecursiveDirectoryError extends Error {
    constructor(path: string) {
        super(`Refusing to delete non-empty directory: ${path}`);
    }
}

/**
 * Error thrown when attempting to move a directory into a non-empty destination.
 *
 * @group Userspace
 * @category Filesystem
 */
export class MoveDestinationDirectoryNotEmptyError extends Error {
    constructor(path: string) {
        super(`Destination directory is not empty: ${path}`);
    }
}

/**
 * Error thrown when attempting to write to a read-only path, or when attemping to write to a protected path without privilege.
 *
 * @group Userspace
 * @category Filesystem
 */
export class ReadOnlyError extends Error {
    constructor(path: string) {
        super(`Path is read-only: ${path}`);
    }
}

/**
 * Error thrown when attempting to read a protected file without privilege.
 *
 * @group Userspace
 * @category Filesystem
 */
export class ProtectedFileReadError extends Error {
    constructor(path: string) {
        super(`Path is protected and cannot be read: ${path}`);
    }
}

/**
 * Where programs keep state of their own, in a directory per program named after the program's identity (see {@link Kernel.get_private_storage_path}).
 * Userspace can neither read nor change it, apart from each program's own directory.
 */
export const PRIVATE_STORAGE_ROOT = "/var/lib/private";

/**
 * Kernel only. Directories userspace can't change (each one and everything under it), as only the kernel or a kernel function the user allows may.
 * /usr/lib holds what installed packages ship, which their programs in /usr/bin trust.
 */
export const WRITE_PROTECTED_PATHS: readonly string[] = ["/sys", "/boot", "/etc/services/privileged", "/etc/ssh", "/bin", "/usr/bin", "/usr/lib", PRIVATE_STORAGE_ROOT];

/**
 * Kernel only. Directories whose contents userspace can't read. Listing each directory itself is allowed (e.g. which programs have private storage), reading anything under it isn't.
 */
export const READ_PROTECTED_PATHS: readonly string[] = ["/etc/ssh", PRIVATE_STORAGE_ROOT];

const is_within = (absolute_path: string, dir: string): boolean => absolute_path === dir || absolute_path.startsWith(`${dir}/`);

// some disks ignore case, and spaces and dots on the ends of names, so /BIN and "/bin." can both mean /bin
const get_comparable_parts = (path: string): string[] =>
    path.split("/")
        .map((part) => part.replace(/^ +|[ .]+$/g, "").toUpperCase().toLowerCase())
        .filter((part) => part.length > 0);

// FAT also gives long names a short version, e.g. PRIVIL~1 for privileged
const could_be_same_name = (part: string, protected_part: string): boolean =>
    part === protected_part || (protected_part.length > 8 && /~\d/.test(part));

// deliberately loose, so only use this for refusing access, never for granting it
const could_be_within = (absolute_path: string, protected_path: string, include_itself: boolean): boolean => {
    const parts = get_comparable_parts(absolute_path);
    const protected_parts = get_comparable_parts(protected_path);

    if (parts.length < protected_parts.length || (!include_itself && parts.length === protected_parts.length)) {
        return false;
    }

    return protected_parts.every((protected_part, index) => could_be_same_name(parts[index], protected_part));
};

// whether a protected path could be somewhere inside a directory. as loose as could_be_within, so the same applies
const could_contain = (absolute_path: string, protected_path: string): boolean => {
    const parts = get_comparable_parts(absolute_path);
    const protected_parts = get_comparable_parts(protected_path);

    return parts.length < protected_parts.length && parts.every((part, index) => could_be_same_name(part, protected_parts[index]));
};

/**
 * Kernel only. Whether userspace is refused changing an absolute path.
 * @param private_storage The process's own private storage (see {@link Kernel.get_private_storage_path}), which it may change.
 */
export const is_write_protected = (absolute_path: string, private_storage: string | null = null): boolean => {
    if (private_storage !== null && is_within(absolute_path, private_storage)) {
        return false;
    }

    return WRITE_PROTECTED_PATHS.some((protected_path) => could_be_within(absolute_path, protected_path, true));
};

/**
 * Kernel only. Whether userspace is refused moving, deleting or replacing an absolute path, as it's either protected or has something protected inside it.
 * @param private_storage The process's own private storage (see {@link Kernel.get_private_storage_path}), which it may change.
 */
export const is_tree_protected = (absolute_path: string, private_storage: string | null = null): boolean =>
    is_write_protected(absolute_path, private_storage) || WRITE_PROTECTED_PATHS.some((protected_path) => could_contain(absolute_path, protected_path));

/**
 * Kernel only. Whether userspace is refused reading an absolute path.
 * @param private_storage The process's own private storage (see {@link Kernel.get_private_storage_path}), which it may read.
 */
export const is_read_protected = (absolute_path: string, private_storage: string | null = null): boolean => {
    if (private_storage !== null && is_within(absolute_path, private_storage)) {
        return false;
    }

    return READ_PROTECTED_PATHS.some((protected_path) => could_be_within(absolute_path, protected_path, false));
};

/**
 * Event types emitted after filesystem operations.
 *
 * @group Userspace
 * @category Filesystem
 */
export enum FSEventType {
    READING_FILE,
    WROTE_FILE,
    DELETED_FILE,
    MOVED_FILE,
    SET_READONLY,

    LISTING_DIR,
    MADE_DIR,
    DELETED_DIR,
    MOVED_DIR,

    REMOVED_SET_CWD,
    REMOVED_GETTING_CWD,

    SET_HOME,
    GETTING_HOME,
    SET_ROOT,
    GETTING_ROOT,

    CHECKING_EXISTS,
    CHECKING_DIR_EXISTS,
}

// TODO: ensure all functions fire these events (opfs doesnt at all yet!)

/**
 * Handler type for filesystem events.
 * @param data Various string data related to the event, but most likely a path.
 * @param fs The filesystem instance emitting the event.
 *
 * @group Userspace
 * @category Filesystem
 */
export type FSEventHandler = (data: string, fs: AbstractFileSystem) => void;

/**
 * How the RPC layer accesses the filesystem's userspace proxy: these members read synchronously, everything else goes to the kernel.
 * @hidden
 */
export const USERSPACE_FILESYSTEM_ANNOTATIONS = {
    get_unique_fs_type_name: "constant",
    is_ephemeral: "constant",
    get_cwd: "mirrored",
    get_home: "mirrored",
    get_root: "mirrored",
    join: join_path,
    absolute: absolute_from_source,
} as const;

/**
 * Interface for interacting with the chosen filesystem implementation from userspace.
 *
 * For the privileged API, see {@link AbstractFileSystem}.
 *
 * @group Userspace
 * @category Filesystem
 */
export interface UserspaceFileSystem {
    /** @hidden */
    readonly [sync_members]?: (member: keyof typeof USERSPACE_FILESYSTEM_ANNOTATIONS) => void;
    get_unique_fs_type_name(): string;
    is_ephemeral(): boolean;
    erase_all(): Promise<void>;
    read_file(path: string, as_uint?: boolean): Promise<string | Uint8Array>;
    write_file(path: string, data: string | Uint8Array, force?: boolean): Promise<void>;
    delete_file(path: string): Promise<void>;
    move_file(path: string, new_path: string): Promise<void>;
    list_dir(path: string, dirs_first?: boolean): Promise<string[]>;
    make_dir(path: string): Promise<void>;
    delete_dir(path: string, recursive?: boolean): Promise<void>;
    move_dir(src: string, dest: string, force_move_inside?: boolean): Promise<void>;
    set_readonly(path: string, readonly: boolean): Promise<void>;
    is_readonly(path: string): Promise<boolean>;
    /**
     * Whether the kernel protects a path from this program, so changing it (or reading it, with access "read") needs a kernel func the user allows.
     * Use access "tree" before moving or deleting something, as that is also refused for a directory with a protected path inside it.
     * Unlike {@link is_readonly}, this is about the path itself rather than a file's read-only flag. A program's own private storage is never protected from it.
     */
    is_protected(path: string, access?: "write" | "read" | "tree"): Promise<boolean>;
    exists(path: string): Promise<boolean>;
    dir_exists(path: string): Promise<boolean>;
    join(base_dir: string, ...paths: string[]): string;
    absolute(path: string): string;
    get_cwd(): string;
    get_home(): string;
    get_root(): string;
}

// TODO: could protect erase_all but then also need to check recursive deletion, doesnt really gain much

/**
 * Interface for interacting with a filesystem implementation.
 *
 * For the userspace API, see {@link UserspaceFileSystem}.
 *
 * @group Kernel (Privileged)
 * @category Filesystem
 */
export abstract class AbstractFileSystem implements MirrorSource {
    readonly [mirror_source] = true as const;

    //TODO: dry

    // note some members are conventionally private with _ prefix to allow implementations to access them
    // they wont be exposed to userspace though

    _initialised: (() => void);
    #initialise_promise = new Promise<void>((resolve) => {
        this._initialised = resolve;
    });

    wait_until_initialised(): Promise<void> {
        return this.#initialise_promise;
    }

    readonly #callbacks: Map<FSEventType, FSEventHandler[]> = new Map();

    _root = "/";
    _home = "/home";

    abstract get_unique_fs_type_name(): string;
    is_ephemeral(): boolean {
        return false;
    }

    abstract erase_all(): Promise<void>;

    register_callback(event_type: FSEventType, callback: FSEventHandler): () => void {
        // if there are no callbacks for this event type, create an empty array
        if (!this.#callbacks.has(event_type)) {
            this.#callbacks.set(event_type, []);
        }

        // add callback to array
        this.#callbacks.get(event_type)!.push(callback);

        // return function to remove callback
        return () => {
            this.#callbacks.get(event_type)!.splice(this.#callbacks.get(event_type)!.indexOf(callback), 1);
        }
    }

    _call_callbacks(event_type: FSEventType, data: string): void {
        // call all callbacks
        for (const callback of this.#callbacks.get(event_type) ?? []) {
            callback(data, this);
        }
    }


    abstract read_file_direct(path: string, as_uint: boolean): Promise<string | Uint8Array>;
    abstract write_file_direct(path: string, data: string | Uint8Array): Promise<void>;
    abstract delete_file_direct(path: string): Promise<void>;
    // does not check if destination exists
    abstract move_file_direct(src: string, new_path: string): Promise<void>;
    abstract set_readonly_direct(path: string, readonly: boolean): Promise<void>;
    abstract is_readonly_direct(path: string): Promise<boolean>;


    async read_file(path: string, as_uint = false): Promise<string | Uint8Array> {
        this._call_callbacks(FSEventType.READING_FILE, path);

        return await this.read_file_direct(path, as_uint);
    }

    async write_file(path: string, data: string | Uint8Array, force = false): Promise<void> {
        // check if file is readonly
        let readonly = false;
        if (await this.exists(path)) {
            readonly = await this.is_readonly(path);
            
            if (!force && readonly) {
                throw new ReadOnlyError(path);
            }
        }

        await this.write_file_direct(path, data);
        this._call_callbacks(FSEventType.WROTE_FILE, path);
    }

    async delete_file(path: string): Promise<void> {
        await this.delete_file_direct(path);
        this._call_callbacks(FSEventType.DELETED_FILE, path);
    }

    // does not check if destination exists
    async move_file(path: string, new_path: string): Promise<void> {
        if (path === new_path) {
            return;
        }

        await this.move_file_direct(path, new_path);
        this._call_callbacks(FSEventType.MOVED_FILE, path);
    }

    async set_readonly(path: string, readonly: boolean): Promise<void> {
        // check if file exists
        if (!await this.exists(path)) {
            throw new PathNotFoundError(path);
        }

        await this.set_readonly_direct(path, readonly);
        this._call_callbacks(FSEventType.SET_READONLY, path);
    }

    async is_readonly(path: string): Promise<boolean> {
        // check if file exists
        if (!await this.exists(path)) {
            throw new PathNotFoundError(path);
        }

        // if not, check on disk (cannot cache as would need to read content, causes recursive call)
        return this.is_readonly_direct(path);
    }


    abstract list_dir(path: string, dirs_first?: boolean): Promise<string[]>;
    // (recursive)
    abstract make_dir(path: string): Promise<void>;
    abstract delete_dir_direct(path: string, recursive: boolean): Promise<void>;
    abstract move_dir_direct(src: string, dest: string, force_move_inside: boolean): Promise<void>;

    async delete_dir(path: string, recursive = false): Promise<void> {
        await this.delete_dir_direct(path, recursive);
    }

    async move_dir(src: string, dest: string, force_move_inside = false): Promise<void> {
        await this.move_dir_direct(src, dest, force_move_inside);
    }

    get_home(): string {
        this._call_callbacks(FSEventType.GETTING_HOME, this._home);
        return this._home;
    }

    set_home(path: string): void {
        this._home = path;
        notify_mirror_change(this);
        this._call_callbacks(FSEventType.SET_HOME, path);
    }

    get_root(): string {
        this._call_callbacks(FSEventType.GETTING_ROOT, this._root);
        return this._root;
    }

    set_root(path: string): void {
        this._root = path;
        notify_mirror_change(this);
        this._call_callbacks(FSEventType.SET_ROOT, path);
    }


    abstract exists_direct(path: string): Promise<boolean>;
    abstract dir_exists(path: string): Promise<boolean>;

    async exists(path: string): Promise<boolean> {
        // if not, check if it exists on disk
        this._call_callbacks(FSEventType.CHECKING_EXISTS, path);
        return this.exists_direct(path);
    }

    absolute(path: string, cwd?: string): string {
        return resolve_absolute_path(path, {root: this._root, home: this._home, cwd});
    }

    join(base_dir: string, ...paths: string[]): string {
        return join_path(base_dir, ...paths);
    }

    /**
     * @param get_private_storage Gives the process's own private storage, which it may read and change. Asked on each check, as the kernel may only know who the process is once its program is found.
     */
    static create_userspace_proxy(fs: AbstractFileSystem, process: ProcessContext, get_private_storage: () => string | null = () => null): UserspaceFileSystem {
        const self = fs;
        const proxy = Object.create(null);

        // write protect certain kernel secured paths
        const check_path_for_writing = (path: string): string => {
            const absolute_path = self.absolute(path, process.cwd);

            // TODO: allow priv programs to add to protection
            if (is_write_protected(absolute_path, get_private_storage())) {
                throw new ReadOnlyError(absolute_path);
            }

            return absolute_path;
        };

        // moving, deleting or replacing a directory would do the same to any protected paths inside it
        const check_tree_for_writing = (path: string): string => {
            const absolute_path = self.absolute(path, process.cwd);

            if (is_tree_protected(absolute_path, get_private_storage())) {
                throw new ReadOnlyError(absolute_path);
            }

            return absolute_path;
        };

        // read protect even more locked down paths
        const check_path_for_reading = (path: string): string => {
            const absolute_path = self.absolute(path, process.cwd);

            if (is_read_protected(absolute_path, get_private_storage())) {
                throw new ProtectedFileReadError(absolute_path);
            }

            return absolute_path;
        }

        Object.defineProperties(proxy, {
            get_unique_fs_type_name: { value: () => self.get_unique_fs_type_name(), enumerable: true },
            is_ephemeral: { value: () => self.is_ephemeral(), enumerable: true },
            erase_all: { value: () => self.erase_all(), enumerable: true },
            read_file: { value: (path: string, as_uint?: boolean) => self.read_file(check_path_for_reading(path), as_uint), enumerable: true },
            list_dir: { value: (path: string, dirs_first?: boolean) => self.list_dir(check_path_for_reading(path), dirs_first), enumerable: true },
            exists: { value: (path: string) => self.exists(self.absolute(path, process.cwd)), enumerable: true },
            dir_exists: { value: (path: string) => self.dir_exists(self.absolute(path, process.cwd)), enumerable: true },
            is_readonly: {
                value: async (path: string) => {
                    try {
                        check_path_for_writing(path);
                    } catch (e) {
                        if (e instanceof ReadOnlyError) {
                            return true;
                        }

                        throw e;
                    }

                    return await self.is_readonly(self.absolute(path, process.cwd));
                },
                enumerable: true
            },
            is_protected: {
                value: async (path: string, access: "write" | "read" | "tree" = "write") => {
                    try {
                        if (access === "read") {
                            check_path_for_reading(path);
                        } else if (access === "tree") {
                            check_tree_for_writing(path);
                        } else {
                            check_path_for_writing(path);
                        }
                    } catch (e) {
                        if (e instanceof ReadOnlyError || e instanceof ProtectedFileReadError) {
                            return true;
                        }

                        throw e;
                    }

                    return false;
                },
                enumerable: true
            },
            join: { value: (base: string, ...paths: string[]) => self.join(base, ...paths), enumerable: true },
            absolute: { value: (path: string) => self.absolute(path, process.cwd), enumerable: true },
            get_home: { value: () => self.get_home(), enumerable: true },
            get_root: { value: () => self.get_root(), enumerable: true },
            write_file: {
                value: (path: string, data: string | Uint8Array, force?: boolean) =>
                    self.write_file(check_tree_for_writing(path), data, force),
                enumerable: true
            },
            delete_file: {
                value: (path: string) => self.delete_file(check_tree_for_writing(path)),
                enumerable: true
            },
            move_file: {
                value: (path: string, new_path: string) => {
                    return self.move_file(check_tree_for_writing(path), check_tree_for_writing(new_path));
                },
                enumerable: true
            },
            make_dir: {
                value: (path: string) => self.make_dir(check_path_for_writing(path)),
                enumerable: true
            },
            delete_dir: {
                value: (path: string, recursive?: boolean) => self.delete_dir(check_tree_for_writing(path), recursive),
                enumerable: true
            },
            move_dir: {
                value: async (src: string, dest: string, move_inside?: boolean) => {
                    const absolute_src = check_tree_for_writing(src);
                    const absolute_dest = check_path_for_writing(dest);

                    // it goes inside the destination if that exists, otherwise it becomes the destination
                    check_tree_for_writing(self.join(absolute_dest, absolute_src.split("/").pop() as string));

                    if (!await self.dir_exists(absolute_dest)) {
                        check_tree_for_writing(absolute_dest);
                    }

                    return await self.move_dir(absolute_src, absolute_dest, move_inside);
                },
                enumerable: true
            },
            set_readonly: {
                value: (path: string, readonly: boolean) => self.set_readonly(check_path_for_writing(path), readonly),
                enumerable: true
            },

            // helper for compatability
            get_cwd: { value: () => self.absolute(process.cwd), enumerable: true },
        });

        return finalise_userspace_proxy(proxy, USERSPACE_FILESYSTEM_ANNOTATIONS, [
            fs,
            process
        ]);
    }
}

// TODO: need a way to block programs from accessing the localstorage/OPFS themselves directly, maybe need a function wrapper for that to shadow it away?

// TODO: doc methods in both interfaces!

// TODO: prob worth refactoring fs so the kernel manages readonly list itself somewhere on the fs protected, and we dont all reinvent it in impls
