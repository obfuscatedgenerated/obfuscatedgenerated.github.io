import type {Program} from "@ollieos/kernel/types";
import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";

export default {
    name: "download",
    description: "Saves a file from OllieOS to your device.",
    usage_suffix: "[-h] path",
    arg_descriptions: {
        "Arguments:": {
            "path": "The file to save."
        },
        "Flags:": {
            "-h": "Print this help message."
        }
    },
    compat: "3.0.0",
    requires_capabilities: ["save_file"],
    main: async (data) => {
        // extract from data to make code less verbose
        const {kernel, term} = data;

        // extract from ANSI to make code less verbose
        const {PREFABS, STYLE} = ANSI;

        const print_error = (message: string) => {
            term.writeln(`${PREFABS.error}${message}${STYLE.reset_all}`);
        };

        const {positionals, exit_code} = await parse_args(data);
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length !== 1) {
            print_error("Specify one file.");
            return 1;
        }

        const fs = kernel.get_fs();
        const path = fs.absolute(positionals[0]);

        if (await fs.dir_exists(path)) {
            print_error(`Is a directory: ${path}`);
            return 1;
        }

        if (!(await fs.exists(path))) {
            print_error(`No such file: ${path}`);
            return 1;
        }

        // the kernel only runs this program where the platform has save_file
        const platform = kernel.get_platform()!;

        try {
            const name = path.split("/").pop() as string;
            const contents = await fs.read_file(path, true) as Uint8Array;

            const saved = await platform.call("save_file", {name, data: contents});
            if (!saved) {
                term.writeln("Cancelled.");
                return 1;
            }
        } catch (e) {
            print_error(`Failed to download ${path}: ${(e as Error).message}`);
            return 1;
        }

        term.writeln(`Sent ${PREFABS.file_path}${path}${STYLE.reset_all} to your device.`);
        return 0;
    }
} satisfies Program;
