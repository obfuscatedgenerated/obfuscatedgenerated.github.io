import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import type { Program } from "../../../../src/types";

import {helper_completion_options} from "@ollieos/lib/completion_helpers";

export default {
    name: "kill",
    description: "Kill a process by its PID.",
    usage_suffix: "[-h] PID",
    arg_descriptions: {
        "Arguments:": {
            "PID": "The PID of the process to kill."
        },
        "Flags:": {
            "-h": "Print this help message."
        }
    },
    compat: "3.0.0",
    completion: async (data) => {
        if (data.arg_index === 0) {
            const pm = data.kernel.get_process_manager();
            const pids = pm.list_pids().map((pid) => pid.toString());
            return helper_completion_options(pids)(data);
        }

        return [];
    },
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term } = data;

        // extract from ANSI to make code less verbose
        const { STYLE, PREFABS } = ANSI;

        const {positionals, exit_code} = await parse_args(data);
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length !== 1) {
            term.writeln(`${PREFABS.error}Exactly one argument (PID) expected.${STYLE.reset_all}`);
            return 1;
        }

        // TODO: support more kill signals as arguments

        // get process manager
        const pm = kernel.get_process_manager();
        const pid = parseInt(positionals[0]);

        if (isNaN(pid)) {
            term.writeln(`${PREFABS.error}Invalid PID provided.${STYLE.reset_all}`);
            return 1;
        }

        const killed = await pm.kill(pid, 143); // SIGTERM
        if (!killed) {
            term.writeln(`${PREFABS.error}No process found with PID ${pid}.${STYLE.reset_all}`);
            return 1;
        }

        return 0;
    }
} satisfies Program;

// TODO: move this to be literal SIGTERM and SIGKILL signals sent to processes
