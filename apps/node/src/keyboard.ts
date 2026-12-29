import readline from "node:readline";
import type { NodeTerminalDriver } from "./node_terminal";

export const setup_keypress_events = (driver: NodeTerminalDriver) => {
    if (!process.stdin.isTTY) {
        // don't set up keypresses if stdin is not a TTY (e.g. piped)
        return;
    }

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    process.stdin.on("keypress", (char: string, key: readline.Key) => {
        if (char === "\u0003") { // Ctrl+C
            // TODO: remove this but fix shutdown
            process.exit(0);
        }

        // TODO: hide unhandled key event console warning

        // handle special keys
        // TODO: JANK!
        if (key.name === "escape") {
            char = "\x1b";
        } else if (key.name === "delete") {
            char = "\x7f";
        } else if (key.name === "up") {
            char = "\x1b[A";
        } else if (key.name === "down") {
            char = "\x1b[B";
        } else if (key.name === "left") {
            char = "\x1b[D";
        } else if (key.name === "right") {
            char = "\x1b[C";
        } else if (key.name?.startsWith("f") && (key.name.length === 2 || key.name.length === 3)) {
            // Function keys like F1, F2, etc.
            // determine char from bonkers process (what were they thinking)
            const number = parseInt(key.name.slice(1));
            if (number === 1) {
                char = "\x1bOP"; // F1
            } else if (number === 2) {
                char = "\x1bOQ"; // F2
            } else if (number === 3) {
                char = "\x1bOR"; // F3
            } else if (number === 4) {
                char = "\x1bOS"; // F4
            } else if (number === 5) {
                char = "\x1b[15~"; // F5
            } else if (number >= 6 && number <= 10) {
                char = `\x1b[${number + 11}~`; // F6 - F10
            } else if (number >= 11) {
                char = `\x1b[${number + 12}~`; // F11, F12, etc.
                // if this doesn't work for your keyboard with more than 12 function keys, then that's a shame isn't it
            }
        }

        if (!char) {
            console.warn("Improperly handled special key:", key.name);
            return;
        }

        driver.handle_key(char);
    });
}
