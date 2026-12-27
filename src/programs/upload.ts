import type {Program} from "../types";
import type {PlatformFile} from "../kernel/platform_capabilities";
import {ANSI} from "../lib/ansi";
import {helper_completion_directories} from "../lib/completion_helpers";

export default {
    name: "upload",
    description: "Copies files from your device into OllieOS.",
    usage_suffix: "[-f] [directory]",
    arg_descriptions: {
        "Flags:": {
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
        const {kernel, term, args} = data;

        // extract from ANSI to make code less verbose
        const {PREFABS, STYLE} = ANSI;

        const print_error = (message: string) => {
            term.writeln(`${PREFABS.error}${message}${STYLE.reset_all}`);
        };

        const overwrite = args.includes("-f");
        const directories = args.filter((arg) => arg !== "-f");

        if (directories.length > 1) {
            print_error("Specify only one directory.");
            return 1;
        }

        const fs = kernel.get_fs();
        const directory = directories.length === 1 ? fs.absolute(directories[0]) : fs.get_cwd();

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

        let exit_code = 0;

        for (const file of files) {
            const destination = fs.join(directory, file.name);

            if (await fs.dir_exists(destination)) {
                print_error(`Skipped, as there is a directory with that name: ${destination}`);
                exit_code = 1;
                continue;
            }

            if (!overwrite && await fs.exists(destination)) {
                print_error(`Skipped, as it already exists (use -f to overwrite): ${destination}`);
                exit_code = 1;
                continue;
            }

            try {
                await fs.write_file(destination, file.data);
                term.writeln(`Uploaded ${PREFABS.file_path}${destination}${STYLE.reset_all}`);
            } catch (e) {
                print_error(`Failed to write ${destination}: ${(e as Error).message}`);
                exit_code = 1;
            }
        }

        return exit_code;
    }
} satisfies Program;
