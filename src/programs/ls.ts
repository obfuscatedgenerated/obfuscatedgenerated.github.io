import {ANSI, ansi_escape_regex, ansi_unescaped_regex} from "../lib/ansi";
import type { Program } from "../types";

export default {
    name: "ls",
    description: "List files in the current or another directory.",
    usage_suffix: "[-h] [-a] [path]",
    arg_descriptions: {
        "Arguments:": {
            "path": "The path to the directory to list. Defaults to the current directory."
        },
        "Flags:": {
            "-h": "Show this help message.",
            "-a": "Show hidden files."
        }
    },
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, shell, args, term } = data;

        // extract from ANSI to make code less verbose
        const { STYLE, PREFABS } = ANSI;

        // get filesystem
        const fs = kernel.get_fs();

        // parse arguments
        let show_hidden = false;
        let path = fs.get_cwd();

        for (const arg of args) {
            switch (arg) {
                case "-a":
                    show_hidden = true;
                    break;
                case "-h": {
                    const spawn_result = await kernel.spawn("help", ["ls"], shell);
                    const exit_code = await spawn_result.completion;
                    spawn_result.process.kill(exit_code);
                    return exit_code;
                }
                default:
                    path = fs.absolute(arg);
            }
        }

        // check if path is a directory and exists
        if (!(await fs.dir_exists(path))) {
            term.writeln(`${PREFABS.error}No such directory: ${path}${STYLE.reset_all}`);
            return 1;
        }

        // list dir
        let dir = await fs.list_dir(path);

        // sort alphabetically (usually already sorted by Object.keys but just in case)
        dir.sort();

        // filter out hidden files
        if (!show_hidden) {
            dir = dir.filter((file) => !file.startsWith("."));
        }

        // checked together, as each one is a round trip to the kernel
        const are_dirs = await Promise.all(dir.map((file) => fs.dir_exists(fs.join(path, file))));

        // fit as many files as possible on one line, with a space between each, otherwise wrap
        const max_width = term.cols;
        let line = "";

        for (const [file_index, file] of dir.entries()) {
            // check if file will fit on current line
            const real_length = line.replace(ansi_escape_regex(), "").replace(ansi_unescaped_regex(), "").length;
            if (real_length + file.length + 1 > max_width) {
                // write line and reset
                term.writeln(line);
                line = "";
            }

            // add to line
            const colour = are_dirs[file_index] ? PREFABS.dir_name : PREFABS.file_path;
            line += `${colour}${file}${STYLE.reset_all} `;
        }

        // write last line
        term.writeln(line);

        return 0;
    }
} satisfies Program;