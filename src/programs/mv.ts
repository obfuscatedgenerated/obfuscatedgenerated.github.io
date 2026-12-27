import type { KernelFuncs, Program } from "../types";
import {ANSI} from "../lib/ansi";

// the userspace filesystem refuses kernel protected paths, so this uses the kernel's own, after the user has allowed it
export const kernel_funcs = {
    move_protected: async ({kernel}, input: {source: string, destination: string, move_inside: boolean}) => {
        // input comes from userspace, so nothing about it is assumed
        if (typeof input?.source !== "string" || !input.source.startsWith("/") || typeof input.destination !== "string" || !input.destination.startsWith("/") || typeof input.move_inside !== "boolean") {
            throw new TypeError("move_protected expects absolute source and destination paths and the move_inside flag");
        }

        const fs = kernel.get_fs();
        const source = fs.absolute(input.source, "/");
        const destination = fs.absolute(input.destination, "/");

        if (await fs.dir_exists(source)) {
            await fs.move_dir(source, destination, input.move_inside);
        } else {
            await fs.move_file(source, destination);
        }
    },
} satisfies KernelFuncs;

export default {
    name: "mv",
    description: "Moves files and directories.",
    usage_suffix: "[-n] source destination",
    arg_descriptions: {
        "Arguments:": {
            "source": "The file or directory to move.",
            "destination": "The new location for the file or directory.",
            "-n": "Do not overwrite an existing file."
        }
    },
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, args, term } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE } = ANSI;

        // get fs
        const fs = kernel.get_fs();

        // check for -n
        let no_overwrite = false;
        //if (args.includes("-n")) {
            // TODO: why do programs care about flag order? should they? TODO argparse in lib
            //// remove -n from args
            //args.splice(args.indexOf("-n"), 1);
        if (args[0] === "-n") {
            no_overwrite = true;
            args.shift();
        }

        if (args.length !== 2) {
            term.writeln(`${PREFABS.error}Specify the source and destination.${STYLE.reset_all}`);
            return 1;
        }

        // get source and destination
        const source = fs.absolute(args[0]);
        const raw_destination = args[1];
        const ended_with_slash = raw_destination.endsWith("/");
        let destination = fs.absolute(raw_destination);

        // check if source exists
        if (!(await fs.exists(source))) {
            term.writeln(`${PREFABS.error}No such file or directory: ${source}${STYLE.reset_all}`);
            return 1;
        }

        // a file moved to a directory goes inside it. move_dir does this itself for directories
        if (!(await fs.dir_exists(source)) && await fs.dir_exists(destination)) {
            destination = fs.join(destination, source.split("/").pop() as string);

            if (await fs.dir_exists(destination)) {
                term.writeln(`${PREFABS.error}Cannot replace a directory with a file: ${destination}${STYLE.reset_all}`);
                return 1;
            }
        }

        // the source is deleted after it is copied, so moving something onto or into itself would lose it
        if (destination === source || destination.startsWith(`${source}/`)) {
            term.writeln(`${PREFABS.error}Cannot move ${source} onto or into itself.${STYLE.reset_all}`);
            return 1;
        }

        if (no_overwrite && await fs.exists(destination)) {
            term.writeln(`${PREFABS.error}File or directory already exists: ${destination}${STYLE.reset_all}`);
            return 1;
        }

        // protected paths (at either end) are moved through the kernel, asking the user first
        if (await fs.is_protected(source) || await fs.is_protected(destination)) {
            try {
                await kernel.request_kernel_func("move_protected", `Move the protected path ${source} to ${destination}`, {source, destination, move_inside: ended_with_slash});
            } catch (e) {
                if (e instanceof Error && e.name === "NotAllowedError") {
                    term.writeln(`${PREFABS.error}Permission denied.${STYLE.reset_all}`);
                    return 1;
                }

                term.writeln(`${PREFABS.error}Error moving: ${(e as Error).message}${STYLE.reset_all}`);
                return 1;
            }

            return 0;
        }

        // move source to destination
        // TODO: abstractfilesystem should have a file_exists function so we don't have to check if it's a directory first
        if (await fs.dir_exists(source)) {
            // force move inside if ended with slash
            try {
                await fs.move_dir(source, destination, ended_with_slash);
            } catch (e) {
                term.writeln(`${PREFABS.error}Error moving directory: ${(e as Error).message}${STYLE.reset_all}`);
                return 1;
            }
        } else if (await fs.exists(source)) {
            await fs.move_file(source, destination);
        } else {
            term.writeln(`${PREFABS.error}Source is neither a file nor a directory: ${source}${STYLE.reset_all}`);
            return 1;
        }

        return 0;
    }
} satisfies Program<{kernel_funcs: typeof kernel_funcs}>;
