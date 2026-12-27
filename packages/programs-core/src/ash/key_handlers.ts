import type {UserspaceReadLineKeyHandler} from "../../../../src/kernel/term_ctl";

import type {AshShell} from "./core";
import type {UserspaceKernel} from "../../../../src/kernel";
import {TabCompleter} from "./tab_completion";
import type {Remote} from "../../../../src/kernel/rpc";
import {KEYS} from "@ollieos/lib/keys";
import {UserspaceProcessContext} from "../../../../src/kernel/processes";

export const make_read_line_key_handlers = (shell: AshShell, kernel: Remote<UserspaceKernel>, process: Remote<UserspaceProcessContext>): { [key: string]: UserspaceReadLineKeyHandler } => {
    const tab_completer = new TabCompleter(kernel, shell);

    return {
        // arrow up - previous history
        [KEYS.up]: (_e, term, buffer) => {
            const command = shell.memory.get_previous_history_entry();

            if (command) {
                // bring cursor to end of line
                term.write(" ".repeat(buffer.current_line.length - buffer.current_index));

                // clear current line (and move cursor back to start)
                term.write("\b \b".repeat(buffer.current_line.length));

                // write command
                term.write(command);

                // update current line and index
                buffer.set_current_line(command);
                buffer.set_current_index(command.length);
            }
        },

        // arrow down - next history
        [KEYS.down]: (_e, term, buffer) => {
            const command = shell.memory.get_next_history_entry();

            // bring cursor to end of line
            term.write(" ".repeat(buffer.current_line.length - buffer.current_index));

            // clear current line (and move cursor back to start)
            term.write("\b \b".repeat(buffer.current_line.length));

            if (command) {
                // write command
                term.write(command);

                // update current line and index
                buffer.set_current_line(command);
                buffer.set_current_index(command.length);
            } else {
                // end of history, just clear line
                buffer.set_current_line("");
                buffer.set_current_index(0);
            }
        },

        // tab - tab completion
        [KEYS.tab]: async (_e, term, buffer) => {
            await tab_completer.complete(term, buffer);
        },

        // ctrl c - abort line
        [KEYS.ctrl_c]: async (_e, term, buffer) => {
            // print after the whole line, wherever the cursor is
            term.write(`${buffer.current_line.slice(buffer.current_index)}^C`);

            buffer.set_current_line("");
            buffer.set_current_index(0);
            shell.memory.current_history_index = 0;

            await shell.insert_prompt(true);
        },

        // ctrl d - log out if nothing is typed
        [KEYS.ctrl_d]: (_e, _term, buffer) => {
            if (buffer.current_line === "") {
                process.kill(0);
            }
        },
    }
};
