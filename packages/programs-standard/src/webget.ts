import type { Program } from "@ollieos/kernel/types";
import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";

export default {
    name: "webget",
    description: "Downloads a file from the World Wide Web.",
    usage_suffix: "[-h] url filepath [-o] [-X method] [-H header] [-B body]",
    arg_descriptions: {
        "Arguments:": {
            "url": "The URL to download from.",
            "filepath": "The path to save the file to."
        },
        "Flags:": {
            "System flags:": {
                "-h": "Print this help message.",
                "-o": "Overwrite existing files.",
            },
            "Request flags:": {
                "-X": "Specify a custom HTTP method. (default: GET)",
                "-H": "Add a custom header to the request.",
                "-B": "Specify a custom request body. (only works with POST and PUT methods)"
            }
        }
    },
    compat: "3.0.0",
    // TODO: completion
    main: async (data) => {
        // TODO: replace filename with using piping and send content to stdout

        // extract from data to make code less verbose
        const { kernel, term } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE, FG } = ANSI;

        // get filesystem
        const fs = kernel.get_fs();

        const {flags, positionals, exit_code} = await parse_args(data, {
            overwrite: "-o",
            method: {flag: "-X", takes_value: true},
            headers: {flag: "-H", takes_value: true, repeat: true},
            body: {flag: "-B", takes_value: true},
        });
        if (exit_code !== null) {
            return exit_code;
        }

        const [url, file_path] = positionals;

        // check if the user provided a URL
        if (url === undefined) {
            term.writeln(`${PREFABS.error}A URL is required.${STYLE.reset_all}`);
            return 1;
        }

        // validate url
        try {
            const proc_url = new URL(url);

            if (proc_url.protocol !== "http:" && proc_url.protocol !== "https:") {
                throw new Error("Invalid protocol");
            }
        } catch (e) {
            term.writeln(`${PREFABS.error}Invalid URL. Expected a valid HTTP or HTTPS protocol URL.${STYLE.reset_all}`);
            return 1;
        }

        const headers: Record<string, string> = {};
        for (const header of flags.headers) {
            const split = header.split(": ");

            if (split.length !== 2 || split[0].includes(" ")) {
                term.writeln(`${PREFABS.error}Invalid header. Expected a header in the format "Header-Name: Header-Value".${STYLE.reset_all}`);
                return 1;
            }

            headers[split[0]] = split[1];
        }

        if (positionals.length > 2) {
            term.writeln(`${PREFABS.error}Unexpected string argument.${STYLE.reset_all}`);
            return 1;
        }

        // check if the user provided a filename and i it is not a directory
        if (file_path === undefined) {
            term.writeln(`${PREFABS.error}A file path is required.${STYLE.reset_all}`);
            return 1;
        }

        if (file_path.endsWith("/")) {
            term.writeln(`${PREFABS.error}Cannot write to a directory.${STYLE.reset_all}`);
            return 1;
        }

        // check if the file already exists
        const abs_path = fs.absolute(file_path);
        const exists = await fs.exists(abs_path);

        if (exists && !flags.overwrite) {
            term.writeln(`${PREFABS.error}File already exists.${STYLE.reset_all}`);
            return 1;
        }

        // if overwriting, run initial check of readonly status
        if (flags.overwrite) {
            if (exists && await fs.is_readonly(abs_path)) {
                term.writeln(`${PREFABS.error}File is readonly.${STYLE.reset_all}`);
                return 1;
            }
        }

        // lock the file, creating it if it does not exist
        if (!exists) {
            await fs.write_file(abs_path, "");
        }
        await fs.set_readonly(abs_path, true);

        // fetch the file
        let response: Response;

        term.writeln(`${FG.green}Downloading file...${STYLE.reset_all}`);

        try {
            response = await fetch(url, { method: flags.method ?? "GET", headers, body: flags.body });
        } catch (e) {
            term.writeln(`${PREFABS.error}Failed to fetch file.${STYLE.reset_all}`);
            term.writeln(`${PREFABS.error}${"message" in e ? e.message : e}${STYLE.reset_all}`);
            console.error(e);

            // reset readonly state
            await fs.set_readonly(abs_path, false);

            //  if this wasn't an overwrite, delete the file that was created
            if (!flags.overwrite) {
                await fs.delete_file(abs_path);
            }

            return 1;
        }

        if (!response.ok) {
            term.writeln(`${PREFABS.error}Request not OK.${STYLE.reset_all}`);

            // get the error message
            const text = await response.text();

            if (text !== "") {
                term.writeln(`${PREFABS.error}${text}${STYLE.reset_all}`);
            }

            // reset readonly state
            await fs.set_readonly(abs_path, false);

            //  if this wasn't an overwrite, delete the file that was created
            if (!flags.overwrite) {
                await fs.delete_file(abs_path);
            }

            return 1;
        }

        // written exactly as received, so line endings are only converted when shown
        await fs.write_file(abs_path, new Uint8Array(await response.arrayBuffer()), true);

        // reset readonly state (must've be writable or else this wouldn't be reached)
        await fs.set_readonly(abs_path, false);

        term.writeln(`${FG.green}File downloaded successfully.${STYLE.reset_all}`);

        return 0;
    }
} satisfies Program;