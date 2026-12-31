import {
    AbstractFileSystem,
    FSEventType,
    MoveDestinationDirectoryNotEmptyError,
    NonRecursiveDirectoryError,
    PathNotFoundError
} from "@ollieos/kernel/filesystem";

// these match the folder the node version uses, so either can use the other's
const ROOT_DIR = "/fs";
const READONLY_LIST_PATH = "/fs_readonly_list.json";

// removes double and trailing slashes
const clean_path = (path: string): string => `/${path.split("/").filter((part) => part.length > 0).join("/")}`;

const to_efi_path = (path: string): string => clean_path(`${ROOT_DIR}/${path}`);

const get_parent = (path: string): string => clean_path(path.slice(0, path.lastIndexOf("/")));

const get_name = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

const is_same_data = (left: Uint8Array, right: Uint8Array): boolean =>
    left.length === right.length && left.every((byte, index) => byte === right[index]);

export class EFIDiskFS extends AbstractFileSystem {
    readonly #readonly_paths = new Set<string>();

    get_unique_fs_type_name(): string {
        return "efi_disk";
    }

    constructor() {
        super();

        efi.make_dir(ROOT_DIR);

        if (efi.get_info(READONLY_LIST_PATH)) {
            try {
                const list = new TextDecoder().decode(efi.read_file(READONLY_LIST_PATH));
                this.#readonly_paths = new Set(JSON.parse(list));
            } catch (error) {
                // not worth refusing to boot over
                console.warn("Ignoring the list of read-only files, as it's broken:", error);
            }
        }

        this.make_dir(this._home).then(() => this._initialised());
    }

    #save_readonly_paths() {
        const list = JSON.stringify([...this.#readonly_paths], null, 2);
        efi.write_file(READONLY_LIST_PATH, new TextEncoder().encode(list));
    }

    #get_file(path: string) {
        const info = efi.get_info(to_efi_path(path));

        if (!info || info.is_dir) {
            throw new PathNotFoundError(path);
        }

        return info;
    }

    async erase_all() {
        for (const {name, is_dir} of efi.list_dir(ROOT_DIR)) {
            if (is_dir) {
                await this.delete_dir_direct(`/${name}`, true);
            } else {
                await this.delete_file_direct(`/${name}`);
            }
        }
    }

    async read_file_direct(path: string, as_uint: boolean) {
        this.#get_file(path);

        const data = efi.read_file(to_efi_path(path));
        return as_uint ? data : new TextDecoder().decode(data);
    }

    async write_file_direct(path: string, data: string | Uint8Array) {
        const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
        const efi_path = to_efi_path(path);
        const info = efi.get_info(efi_path);

        if (info?.is_dir) {
            throw new Error(`Is a directory: ${path}`);
        }

        // lots of files get rewritten with the same contents at boot. reading is quicker, and doesn't wear out the disk
        if (info && info.size === bytes.length && is_same_data(efi.read_file(efi_path), bytes)) {
            return;
        }

        await this.make_dir(get_parent(clean_path(path)));
        efi.write_file(efi_path, bytes);
    }

    async delete_file_direct(path: string) {
        this.#get_file(path);
        efi.delete(to_efi_path(path));

        if (this.#readonly_paths.delete(clean_path(path))) {
            this.#save_readonly_paths();
        }
    }

    async move_file_direct(src: string, new_path: string) {
        this.#get_file(src);

        const src_efi_path = to_efi_path(src);
        const new_efi_path = to_efi_path(new_path);

        if (efi.get_info(new_efi_path)?.is_dir) {
            throw new Error(`Is a directory: ${new_path}`);
        }

        if (!efi.get_info(get_parent(new_efi_path))?.is_dir) {
            throw new PathNotFoundError(new_path);
        }

        // there's no way to rename, so it has to be copied
        const data = efi.read_file(src_efi_path);

        if (src_efi_path.toLowerCase() === new_efi_path.toLowerCase()) {
            // the disk ignores case, so these are the same file, and deleting afterwards would delete the new one
            efi.delete(src_efi_path);
            efi.write_file(new_efi_path, data);
        } else {
            efi.write_file(new_efi_path, data);
            efi.delete(src_efi_path);
        }

        if (this.#readonly_paths.delete(clean_path(src))) {
            this.#readonly_paths.add(clean_path(new_path));
            this.#save_readonly_paths();
        }
    }

    async is_readonly_direct(path: string) {
        return this.#readonly_paths.has(clean_path(path));
    }

    async set_readonly_direct(path: string, readonly: boolean) {
        if (readonly) {
            this.#readonly_paths.add(clean_path(path));
        } else {
            this.#readonly_paths.delete(clean_path(path));
        }

        this.#save_readonly_paths();
    }

    async list_dir(path: string, dirs_first = false) {
        this._call_callbacks(FSEventType.LISTING_DIR, path);

        if (!await this.dir_exists(path)) {
            throw new PathNotFoundError(path);
        }

        const entries = efi.list_dir(to_efi_path(path)).sort((entry_a, entry_b) => entry_a.name.localeCompare(entry_b.name));

        // sort is stable, so each group stays in order
        if (dirs_first) {
            entries.sort((entry_a, entry_b) => Number(entry_b.is_dir) - Number(entry_a.is_dir));
        }

        return entries.map(({name}) => name);
    }

    async make_dir(path: string) {
        let current_path = "";

        // only one level can be made at a time
        for (const part of path.split("/").filter((part) => part.length > 0)) {
            current_path += `/${part}`;

            const efi_path = to_efi_path(current_path);
            const info = efi.get_info(efi_path);

            if (!info) {
                efi.make_dir(efi_path);
                this._call_callbacks(FSEventType.MADE_DIR, current_path);
            } else if (!info.is_dir) {
                throw new Error(`Not a directory: ${current_path}`);
            }
        }
    }

    async delete_dir_direct(path: string, recursive: boolean) {
        if (clean_path(path) === "/") {
            throw new Error("Cannot delete the root directory");
        }

        if (!await this.dir_exists(path)) {
            throw new PathNotFoundError(path);
        }

        const entries = efi.list_dir(to_efi_path(path));

        if (!recursive && entries.length > 0) {
            throw new NonRecursiveDirectoryError(path);
        }

        // only empty directories can be deleted
        for (const {name, is_dir} of entries) {
            if (is_dir) {
                await this.delete_dir_direct(`${path}/${name}`, true);
            } else {
                await this.delete_file_direct(`${path}/${name}`);
            }
        }

        efi.delete(to_efi_path(path));
        this._call_callbacks(FSEventType.DELETED_DIR, path);
    }

    async #move_dir_contents(src: string, dest: string) {
        await this.make_dir(dest);

        for (const {name, is_dir} of efi.list_dir(to_efi_path(src))) {
            if (is_dir) {
                await this.#move_dir_contents(`${src}/${name}`, `${dest}/${name}`);
            } else {
                await this.move_file_direct(`${src}/${name}`, `${dest}/${name}`);
            }
        }

        efi.delete(to_efi_path(src));
    }

    async move_dir_direct(src: string, dest: string, force_move_inside: boolean) {
        const src_path = clean_path(src);

        if (src_path === "/") {
            throw new Error("Cannot move the root directory");
        }

        if (!await this.dir_exists(src)) {
            throw new PathNotFoundError(src);
        }

        // moves inside the destination if it's there, otherwise renames to it
        const move_inside = force_move_inside || await this.dir_exists(dest);
        const final_path = clean_path(move_inside ? `${dest}/${get_name(src_path)}` : dest);

        if (!await this.dir_exists(get_parent(final_path))) {
            throw new PathNotFoundError(final_path);
        }

        if (`${final_path}/`.toLowerCase().startsWith(`${src_path}/`.toLowerCase())) {
            throw new Error(`Cannot move a directory into itself: ${src}`);
        }

        if (await this.exists_direct(final_path)) {
            throw new MoveDestinationDirectoryNotEmptyError(final_path);
        }

        await this.#move_dir_contents(src_path, final_path);
    }

    async exists_direct(path: string) {
        return efi.get_info(to_efi_path(path)) !== undefined;
    }

    async dir_exists(path: string) {
        return efi.get_info(to_efi_path(path))?.is_dir ?? false;
    }
}
