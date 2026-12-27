import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import type { Program } from "@ollieos/kernel/types";

export default {
    name: "shutdown",
    description: "Stops the OS.",
    usage_suffix: "[-h] [-r] [-t ms]",
    arg_descriptions: {
        "Flags:": {
            "-h": "Show this help message.",
            "-r": "Reboot the terminal.",
            "-t": "Set the time before shutdown in milliseconds. Default is 1000."
        }
    },
    compat: "3.0.0",
    // TODO: completion
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term, process } = data;

        // extract from ANSI to make code less verbose
        const { FG, STYLE } = ANSI;

        const {flags, positionals, exit_code} = await parse_args(data, {
            restart: "-r",
            time: {flag: "-t", takes_value: true},
        });
        if (exit_code !== null) {
            return exit_code;
        }

        if (positionals.length > 0) {
            term.writeln(`${FG.red}Invalid argument: ${positionals[0]}${STYLE.reset_all}`);
            return 1;
        }

        const time = parseInt(flags.time ?? "1000");
        if (isNaN(time)) {
            term.writeln(`${FG.red}Invalid time: ${flags.time}${STYLE.reset_all}`);
            return 1;
        }

        if (flags.restart) {
            term.writeln(`${FG.red}Restarting...${STYLE.reset_all}`);
        } else {
            term.writeln(`${FG.red}Shutting down...${STYLE.reset_all}`);
        }

        process.create_timeout(async () => {
            // talk to ignition over ipc
            const ipc = kernel.get_ipc();
            const channel_id = await ipc.create_channel("init");

            if (!channel_id) {
                term.writeln(`${FG.red}Failed to communicate with ignition.${STYLE.reset_all}`);
                return;
            }

            ipc.channel_send(channel_id, {
                type: "power",
                action: flags.restart ? "reboot" : "shutdown",
            });
        }, time);

        // hang the terminal until it is shut down or restarted (dont allow any more commands)
        // await an event that will never happen
        return await new Promise<never>(() => {});
    }
} satisfies Program;

