import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import type { Program } from "@ollieos/kernel/types";

import {helper_completion_options} from "@ollieos/lib/completion_helpers";

export default {
    name: "clear",
    description: "Clears the screen, and/or the scrollback.",
    usage_suffix: "[-h | -s | -so]",
    arg_descriptions: {
        "Flags:": {
            "-h": "Show this help message.",
            "-s": "Clear the screen and the scrollback.",
            "-so": "Only clear the scrollback."
        }
    },
    compat: "3.0.0",
    completion: helper_completion_options(["-h", "-s", "-so"]),
    main: async (data) => {
        // extract from data to make code less verbose
        const { shell, term } = data;

        // extract from ANSI to make code less verbose
        const { FG, STYLE, PREFABS } = ANSI;

        const {flags, positionals, exit_code} = await parse_args(data, {scrollback_too: "-s", scrollback_only: "-so"});
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length > 0) {
            term.writeln(`${FG.red}Invalid argument: ${positionals[0]}${STYLE.reset_all}`);
            return 1;
        }

        if (!flags.scrollback_only) {
            term.reset();
        }

        if (flags.scrollback_too || flags.scrollback_only) {
            if (!shell) {
                term.writeln(`${PREFABS.error}Cannot clear scrollback: no shell available.${STYLE.reset_all}`);
                return 1;
            }

            shell.memory.clear_history();
        }

        if (flags.scrollback_only) {
            term.writeln(`${STYLE.bold + FG.gray}Scrollback cleared.${STYLE.reset_all}`);
        }

        return 0;
    }
} satisfies Program;