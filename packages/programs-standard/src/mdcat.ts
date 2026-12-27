import type { Program } from "@ollieos/kernel/types";
import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import {render_markdown} from "@ollieos/lib/markdown";

export default {
    name: "mdcat",
    description: "Reads markdown files and prints them with styling.",
    usage_suffix: "[-h] filepaths...",
    arg_descriptions: {
        "Arguments:": {
            "filepaths": "The paths of the markdown files to read."
        },
        "Flags:": {
            "-h": "Print this help message."
        }
    },
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE } = ANSI;

        const {positionals, exit_code} = await parse_args(data);
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length === 0) {
            term.writeln(`${PREFABS.error}A file path is required.${STYLE.reset_all}`);
            return 1;
        }

        // get filesystem
        const fs = kernel.get_fs();

        for (const filepath of positionals) {
            const abs_path = fs.absolute(filepath);

            // check if the file exists and is a file
            if (await fs.dir_exists(abs_path)) {
                term.writeln(`${PREFABS.error}Cannot read a directory: ${abs_path}${STYLE.reset_all}`);
                return 1;
            }

            if (!(await fs.exists(abs_path))) {
                term.writeln(`${PREFABS.error}File not found: ${abs_path}${STYLE.reset_all}`);
                return 1;
            }

            const content = await fs.read_file(abs_path) as string;
            term.writeln(render_markdown(content, term.cols));
        }

        return 0;
    }
} satisfies Program;
