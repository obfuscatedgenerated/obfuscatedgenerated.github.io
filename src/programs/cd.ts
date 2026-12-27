import {ANSI} from "../lib/ansi";
import type { Program } from "../types";

import {helper_completion_directories} from "../lib/completion_helpers";

export default {
    name: "cd",
    description: "Change directory.",
    usage_suffix: "[path]",
    arg_descriptions: {
        path: "Path to directory to change to. If no path is given, change to home directory."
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