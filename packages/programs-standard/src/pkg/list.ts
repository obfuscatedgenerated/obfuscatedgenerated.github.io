import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import { ProgramMainData } from "../../../../src/types"
import {graph_query} from "./index";

// extract from ANSI to make code less verbose
const { STYLE, FG } = ANSI;
export const list_subcommand = async (data: ProgramMainData) => {
    // extract from data to make code less verbose
    const { args, term } = data;

    // remove subcommand name
    args.shift();

    const {flags, exit_code} = await parse_args(data, {only_top_level: "-t"});
    if (exit_code !== null) {
        return exit_code;
    }

    term.write("\n");

    const pkg_names = graph_query.list_pkgs(flags.only_top_level);

    // print each package, marking top level packages in green, dependencies in white, and unused dependencies in gray
    for (const pkg_name of pkg_names) {
        const info = graph_query.get_pkg_info(pkg_name);

        let color = FG.gray;
        if (info.top_level) {
            color = FG.green;
        } else if (info.dependents.size !== 0) {
            color = FG.white;
        }

        term.writeln(`${STYLE.bold}${color}${pkg_name}${STYLE.no_bold_or_dim}@${info.version}${STYLE.reset_all}`);
    }

    return 0;
}
