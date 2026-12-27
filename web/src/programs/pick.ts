import type {Program} from "ollieos/src/types";
import type {UserspaceFileSystem} from "ollieos/src/kernel/filesystem";
import type {Remote} from "ollieos/src/kernel/rpc";
import {ANSI} from "ollieos/src/lib/ansi";
import {helper_completion_directories} from "ollieos/src/lib/completion_helpers";
import {base64_to_bytes, call_privileged_capability, privileged_capability_kernel_funcs, write_error} from "./platform_helpers";

interface PhotoResult {
    cancelled: boolean;
    name?: string;
    data_base64?: string;
}

// avoids overwriting: photo.jpg -> photo (1).jpg -> photo (2).jpg
const find_free_path = async (fs: Remote<UserspaceFileSystem>, directory: string, file_name: string): Promise<string> => {
    const extension_index = file_name.lastIndexOf(".");
    const base_name = extension_index > 0 ? file_name.slice(0, extension_index) : file_name;
    const extension = extension_index > 0 ? file_name.slice(extension_index) : "";

    let candidate = fs.absolute(`${directory}/${file_name}`);
    for (let copy_number = 1; await fs.exists(candidate); copy_number++) {
        candidate = fs.absolute(`${directory}/${base_name} (${copy_number})${extension}`);
    }
    return candidate;
};

export default {
    name: "pick",
    description: "Imports a photo into OllieOS. Use upload for other files.",
    usage_suffix: "[directory]",
    arg_descriptions: {
        "Arguments:": {
            "directory": "Where to save the photo. Defaults to the current directory."
        }
    },
    compat: "3.0.0",
    completion: helper_completion_directories,
    main: async (data) => {
        const {kernel, term, args} = data;
        const {PREFABS, STYLE} = ANSI;

        const fs = kernel.get_fs();
        const directory = fs.absolute(args[0] ?? ".");
        if (!(await fs.dir_exists(directory))) {
            write_error(term, `No such directory: ${args[0]}`);
            return 1;
        }

        const photo = await call_privileged_capability<PhotoResult>(kernel, term, "pick_photo", "Import a photo");
        if (!photo) {
            return 1;
        }

        if (photo.cancelled || photo.name === undefined || photo.data_base64 === undefined) {
            term.writeln("Nothing picked.");
            return 1;
        }

        const destination = await find_free_path(fs, directory, photo.name);
        await fs.write_file(destination, base64_to_bytes(photo.data_base64));
        term.writeln(`Saved ${PREFABS.file_path}${destination}${STYLE.reset_all}`);

        return 0;
    }
} as Program<{kernel_funcs: typeof kernel_funcs}>;

export const kernel_funcs = privileged_capability_kernel_funcs(["pick_photo"]);
