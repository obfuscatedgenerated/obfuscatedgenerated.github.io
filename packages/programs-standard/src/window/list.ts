import {ANSI} from "@ollieos/lib/ansi";
import {parse_args} from "@ollieos/lib/args";
import { ProgramMainData } from "@ollieos/kernel/types"

// extract from ANSI to make code less verbose
const { STYLE, FG } = ANSI;
export const list_subcommand = async (data: ProgramMainData) => {
    // extract from data to make code less verbose
    const { args, term, kernel } = data;

    // remove subcommand name
    args.shift();

    const {flags, exit_code} = await parse_args(data, {only_visible: "-v", only_invisible: "-i"});
    if (exit_code !== null) {
        return exit_code;
    }

    term.write("\n");

    const wm = kernel.get_window_manager();
    const all_windows = await wm!.get_all_windows();
    for (const win of all_windows) {
        if (flags.only_visible && !win.visible) {
            continue;
        }

        if (flags.only_invisible && win.visible) {
            continue;
        }

        // TODO: source process tracking to show which program opened the window
        const visibility_text = win.visible ? `${FG.green}Visible${STYLE.reset_all}` : `${FG.red}Invisible${STYLE.reset_all}`;
        term.writeln(`- [${win.id}] ${FG.cyan}${win.title}${STYLE.reset_all} : ${visibility_text} owned by PID ${FG.yellow}${win.owner_pid}${STYLE.reset_all}`);
    }

    return 0;
}
