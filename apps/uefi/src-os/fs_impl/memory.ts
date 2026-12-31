import {
    AbstractFileSystem,
    FSEventType,
    MoveDestinationDirectoryNotEmptyError,
    NonRecursiveDirectoryError,
    PathNotFoundError
} from "@ollieos/kernel/filesystem";

interface MemoryFile {
    data: Uint8Array;
    readonly: boolean;
}

type MemoryDir = Map<string, MemoryDir | MemoryFile>;

const split_path = (path: string): string[] => path.split("/").filter((part) => part.length > 0);

export class MemoryFS extends AbstractFileSystem {
    #tree: MemoryDir = new Map();

    get_unique_fs_type_name(): string {
        return "memory";
    }

    override is_ephemeral(): boolean {
        return true;
    }

    constructor() {
        super();

        this.make_dir(this._home).then(() => this._initialised());
    }

    #find(path: string): MemoryDir | MemoryFile | undefined {
        let current: MemoryDir | MemoryFile | undefined = this.#tree;

        for (const part of split_path(path)) {
            if (!(current instanceof Map)) {
                return undefined;
            }

            current = current.get(part);
        }

        return current;
    }

    #get_dir(path: string): MemoryDir {
        const dir = this.#find(path);

        if (!(dir instanceof Map)) {
            throw new PathNotFoundError(path);
        }

        return dir;
    }

    #get_file(path: string): MemoryFile {
        const file = this.#find(path);

        if (file === undefined || file instanceof Map) {
            throw new PathNotFoundError(path);
        }

        return file;
    }

    // the directory something is in, and its name inside it
    #get_parent(path: string): {parent: MemoryDir, name: string} {
        const parts = split_path(path);
        const name = parts.pop();

        if (name === undefined) {
            throw new Error("Cannot do this to the root directory");
        }

        const parent = this.#find(parts.join("/"));

        if (!(parent instanceof Map)) {
            throw new PathNotFoundError(path);
        }

        return {parent, name};
    }

    async erase_all() {
        this.#tree = new Map();
    }

    async read_file_direct(path: string, as_uint: boolean) {
        const {data} = this.#get_file(path);
        return as_uint ? data.slice() : new TextDecoder().decode(data);
    }

    async write_file_direct(path: string, data: string | Uint8Array) {
        await this.make_dir(split_path(path).slice(0, -1).join("/"));

        const {parent, name} = this.#get_parent(path);
        const existing = parent.get(name);

        if (existing instanceof Map) {
            throw new Error(`Is a directory: ${path}`);
        }

        parent.set(name, {
            // copied, so changing the array afterwards doesn't change the file
            data: typeof data === "string" ? new TextEncoder().encode(data) : data.slice(),
            readonly: existing?.readonly ?? false,
        });
    }

    async delete_file_direct(path: string) {
        this.#get_file(path);

        const {parent, name} = this.#get_parent(path);
        parent.delete(name);
    }

    async move_file_direct(src: string, new_path: string) {
        const file = this.#get_file(src);
        const from = this.#get_parent(src);
        const to = this.#get_parent(new_path);

        if (to.parent.get(to.name) instanceof Map) {
            throw new Error(`Is a directory: ${new_path}`);
        }

        from.parent.delete(from.name);
        to.parent.set(to.name, file);
    }

    async set_readonly_direct(path: string, readonly: boolean) {
        this.#get_file(path).readonly = readonly;
    }

    async is_readonly_direct(path: string) {
        const file = this.#find(path);
        return file !== undefined && !(file instanceof Map) && file.readonly;
    }

    async list_dir(path: string, dirs_first = false) {
        this._call_callbacks(FSEventType.LISTING_DIR, path);

        const dir = this.#get_dir(path);
        const names = [...dir.keys()].sort((name_a, name_b) => name_a.localeCompare(name_b));

        // sort is stable, so each group stays in order
        if (dirs_first) {
            names.sort((name_a, name_b) => Number(dir.get(name_b) instanceof Map) - Number(dir.get(name_a) instanceof Map));
        }

        return names;
    }

    async make_dir(path: string) {
        let current = this.#tree;
        let current_path = "";

        for (const part of split_path(path)) {
            current_path += `/${part}`;
            let next = current.get(part);

            if (next === undefined) {
                next = new Map();
                current.set(part, next);
                this._call_callbacks(FSEventType.MADE_DIR, current_path);
            }

            if (!(next instanceof Map)) {
                throw new Error(`Not a directory: ${current_path}`);
            }

            current = next;
        }
    }

    async delete_dir_direct(path: string, recursive: boolean) {
        const dir = this.#get_dir(path);

        if (!recursive && dir.size > 0) {
            throw new NonRecursiveDirectoryError(path);
        }

        const {parent, name} = this.#get_parent(path);
        parent.delete(name);
        this._call_callbacks(FSEventType.DELETED_DIR, path);
    }

    async move_dir_direct(src: string, dest: string, force_move_inside: boolean) {
        const dir = this.#get_dir(src);
        const from = this.#get_parent(src);
        const existing = this.#find(dest);

        // moves inside the destination if it's there, otherwise renames to it
        const final_path = existing instanceof Map || force_move_inside ? `${dest}/${from.name}` : dest;
        const to = this.#get_parent(final_path);

        if (`/${split_path(final_path).join("/")}/`.startsWith(`/${split_path(src).join("/")}/`)) {
            throw new Error(`Cannot move a directory into itself: ${src}`);
        }

        if (to.parent.has(to.name)) {
            throw new MoveDestinationDirectoryNotEmptyError(final_path);
        }

        from.parent.delete(from.name);
        to.parent.set(to.name, dir);
    }

    async exists_direct(path: string) {
        return this.#find(path) !== undefined;
    }

    async dir_exists(path: string) {
        return this.#find(path) instanceof Map;
    }
}

// TODO: probably nice for tmpfs when we get to mounts, so could move to kernel
