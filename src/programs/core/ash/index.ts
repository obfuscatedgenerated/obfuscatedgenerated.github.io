import {parse_args} from "../../../lib/args";
import type {Program} from "../../../types";

import {AshShell} from "./core";
import {make_read_line_key_handlers} from "./key_handlers";

export default {
    name: "ash",
    description: "A shell.",
    usage_suffix: "[-h] [--login] [--no-scripts] [workdir]",
    arg_descriptions: {
        "Arguments:": {
            "-h": "Print this help message.",
            "--login": "Start the shell as a login shell. Don't pass this flag manually, it's handled by the system.",
            "--no-scripts": "Do not run any startup scripts like .ashrc or .ash_profile.",
            "workdir": "The working directory to start in. Set after scripts are run. Defaults to the working directory ash was invoked from.",
        }
    },
    compat: "3.0.0",
    main: async (data) => {
        const {kernel, term, process} = data;

        const {flags, positionals, exit_code} = await parse_args(data, {login: "--login", no_scripts: "--no-scripts"});
        if (exit_code !== null) {
            return exit_code;
        }

        const shell = new AshShell(term, kernel, process);

        const env_info = kernel.get_env_info();
        shell.memory.set_variable("VERSION", env_info.version);
        shell.memory.set_variable("ENV", env_info.env);

        const fs = kernel.get_fs();

        // TODO: should scripts run in a consistent workdir like home? or not. should they respect override (requiring argparser)

        const absolute_profile = fs.absolute("~/.ash_profile");
        const absolute_rc = fs.absolute("~/.ashrc");

        // the shell works without these files, so being unable to write them (e.g. the disk is full) doesn't stop it starting
        const create_script = async (path: string, content: string) => {
            if (await fs.exists(path)) {
                return;
            }

            try {
                await fs.write_file(path, content);
            } catch (e) {
                console.error(`Failed to create ${path}:`, e);
            }
        };

        // create .ash_profile file if it doesn't exist
        const profile_content = "# ash configuration file\n# This file is run at login.\n\ncat /etc/motd.txt\necho \"OllieOS v$VERSION ($ENV)\"\n";
        await create_script(absolute_profile, profile_content);

        // create .ashrc file if it doesn't exist
        const rc_content = "# ash configuration file\n# This file is run when a shell is created.\n\n";
        await create_script(absolute_rc, rc_content);

        if (flags.login) {
            // enable screen reader mode if saved by the reader command
            if (await fs.exists("/etc/reader") && await fs.read_file("/etc/reader") === "true") {
                await shell.execute("reader -s on");
            }

            // run .ash_profile, checking it exists again just in case (because why not)
            if (!flags.no_scripts && await fs.exists(absolute_profile)) {
                await shell.run_script(absolute_profile);
            }
        }

        // run .ashrc, checking it exists again just in case (could be deleted in profile)
        if (!flags.no_scripts && await fs.exists(absolute_rc)) {
            await shell.run_script(absolute_rc);
        }

        if (positionals.length > 0) {
            const workdir = positionals[0];
            if (!await fs.dir_exists(workdir)) {
                term.writeln(`${term.ansi.PREFABS.error}No such working directory: ${workdir}${term.ansi.STYLE.reset_all}`);
                return 1;
            }

            process.cwd = fs.absolute(workdir);
        }

        let running = true;
        let final_code = 0;
        process.add_exit_listener((code) => {
            final_code = code;
            running = false;
        });

        const read_line_key_handlers = make_read_line_key_handlers(shell, kernel, process);

        await shell.memory.load_history().catch((e) => console.error("Failed to load shell history:", e));

        while (running) {
            await shell.insert_prompt(true);

            const input = await term.read_line(read_line_key_handlers);
            if (!input.trim()) {
                continue;
            }

            // TODO: have an actual builtin processor instead of just reading input here
            if (input === "exit") {
                running = false;
                break;
            }

            shell.memory.add_history_entry(input);
            await shell.execute(input.trim());
        }

        return final_code;
    }
} satisfies Program;
