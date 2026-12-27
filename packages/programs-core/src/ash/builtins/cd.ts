import {ANSI} from "@ollieos/lib/ansi";
import type { Program } from "../../../../../src/types";

import {helper_completion_directories} from "@ollieos/lib/completion_helpers";

export default {
    name: "cd",
    description: "Change directory.",
    usage_suffix: "[-h] [path]",
    arg_descriptions: {
        "Arguments:": {
            "path": "Path to directory to change to. If no path is given, change to home directory."
        },
        "Flags:": {
            "-h": "Print this help message."
        }
    },
    compat: "3.0.0",
    completion: async (data) => data.arg_index === 0 ? helper_completion_directories(data) : [],
    main: async (data) => {
        // extract from data to make code less verbose
        const { term } = data;

        term.writeln(`${ANSI.PREFABS.error}cd should be handled by the shell instead! This is a stand-in to list on help.${ANSI.STYLE.reset_all}`);
        return 1;
    }
} satisfies Program;