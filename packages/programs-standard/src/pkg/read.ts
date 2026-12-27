import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import {render_markdown} from "@ollieos/lib/markdown";
import type {ProgramMainData} from "@ollieos/kernel/types";
import {graph_query, is_valid_pkg_name, repo_query} from "./index";

// extract from ANSI to make code less verbose
const {STYLE, PREFABS} = ANSI;

export const read_subcommand = async (data: ProgramMainData) => {
    // extract from data to make code less verbose
    const {args, term, kernel} = data;

    // remove subcommand name
    args.shift();

    const {flags, positionals, exit_code} = await parse_args(data, {always_fetch: "-r"});
    if (exit_code !== null) {
        return exit_code;
    }

    if (positionals.length !== 1) {
        term.writeln(`${PREFABS.error}Specify one package.`);
        term.writeln(`Try 'pkg -h' for more information.${STYLE.reset_all}`);
        return 1;
    }

    // the description is shared by every version, so one can be given but makes no difference
    const pkg_name = positionals[0].split("@")[0];
    if (!is_valid_pkg_name(pkg_name)) {
        term.writeln(`${PREFABS.error}Invalid package name: ${positionals[0]}${STYLE.reset_all}`);
        return 2;
    }

    const fs = kernel.get_fs();
    const installed_path = graph_query.get_file_path_in_pkg_dir(fs, pkg_name, "pkg.json");

    let pkg_json: {long_desc?: string} | null;
    if (!flags.always_fetch && graph_query.pkg_is_installed(pkg_name) && await fs.exists(installed_path)) {
        pkg_json = JSON.parse(await fs.read_file(installed_path) as string);
    } else {
        try {
            pkg_json = await repo_query.get_pkg_json(pkg_name);
        } catch (e) {
            term.writeln(`${PREFABS.error}Failed to reach the repository: ${(e as Error).message}${STYLE.reset_all}`);
            return 3;
        }
    }

    if (!pkg_json) {
        term.writeln(`${PREFABS.error}Package not found: ${pkg_name}${STYLE.reset_all}`);
        return 3;
    }

    if (!pkg_json.long_desc?.trim()) {
        term.writeln(`${pkg_name} doesn't have a long description.`);
        return 0;
    }

    term.write("\n");
    term.writeln(render_markdown(pkg_json.long_desc, term.cols));
    return 0;
};
