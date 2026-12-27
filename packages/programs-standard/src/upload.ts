import type {Program} from "../../../src/types";
import type {PlatformFile} from "../../../src/kernel/platform_capabilities";
import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import {helper_completion_directories} from "@ollieos/lib/completion_helpers";

export default {
    name: "upload",
    description: "Copies files from your device into OllieOS.",
    usage_suffix: "[-h] [-f] [directory]",
    arg_descriptions: {
        "Flags:": {
            "-h": "Print this help message.",
            "-f": "Overwrite files that already exist."
        },
        "Arguments:": {
            "directory": "Where to put the files. Defaults to the current directory."
        }
    },
    compat: "3.0.0",
    requires_capabilities: ["pick_files"],
    completion: helper_completion_directories,
    main: async (data) => {
        // extract from data to make code less verbose
        const {kernel, term} = data;

        // extract from ANSI to make code less verbose
        const {PREFABS, STYLE} = ANSI;

        const print_error = (message: string) => {
            term.writeln(`${PREFABS.error}${message}${STYLE.reset_all}`);
        };

        const {flags, positionals, exit_code} = await parse_args(data, {overwrite: "-f"});
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length > 1) {
            print_error("Specify only one directory.");
            return 1;
        }

        const fs = kernel.get_fs();
        const directory = positionals.length === 1 ? fs.absolute(positionals[0]) : fs.get_cwd();

        if (!(await fs.dir_exists(directory))) {
            print_error(`No such directory: ${directory}`);
            return 1;
        }

        if (await fs.is_protected(directory)) {
            print_error(`Permission denied: ${directory}`);
            return 1;
        }

        // the kernel only runs this program where the platform has pick_files
        const platform = kernel.get_platform()!;

        // browsers only open the picker shortly after a keypress, so nothing slow can go before this
        let files: PlatformFile[];
        try {
            files = await platform.call("pick_files");
        } catch (e) {
            print_error((e as Error).message);
            return 1;
        }

        if (files.length === 0) {
            term.writeln("Nothing picked.");
            return 1;
        }

        let had_problem = false;

        for (const file of files) {
            const destination = fs.join(directory, file.name);

            if (await fs.dir_exists(destination)) {
                print_error(`Skipped, as there is a directory with that name: ${destination}`);
                had_problem = true;
                continue;
            }

            if (!flags.overwrite && await fs.exists(destination)) {
                print_error(`Skipped, as it already exists (use -f to overwrite): ${destination}`);
                had_problem = true;
                continue;
            }

            try {
                await fs.write_file(destination, file.data);
                term.writeln(`Uploaded ${PREFABS.file_path}${destination}${STYLE.reset_all}`);
            } catch (e) {
                print_error(`Failed to write ${destination}: ${(e as Error).message}`);
                had_problem = true;
            }
        }

        return had_problem ? 1 : 0;
    }
} satisfies Program;
