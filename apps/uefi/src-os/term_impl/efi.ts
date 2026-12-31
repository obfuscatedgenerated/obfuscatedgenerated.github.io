import type { ConnectedTTY, TerminalDriver } from "@ollieos/kernel/term_ctl";

const drivers = new Set<EFITerminalDriver>();

// passes the key to all registered drivers, which will pass it to their tty if connected
export const dispatch_key = (key: {char: string, scan_code: number}) => {
    for (const driver of drivers) {
        driver.handle_key(key.char);
    }
}

// passes the size to all registered drivers, which will pass it to their tty if connected
export const dispatch_resize = (cols: number, rows: number) => {
    for (const driver of drivers) {
        driver.resize(cols, rows);
    }
}

const ANSI_FOREGROUND: Record<number, number> = {
    30: efi.BLACK,
    31: efi.RED,
    32: efi.GREEN,
    33: efi.BROWN,
    34: efi.BLUE,
    35: efi.MAGENTA,
    36: efi.CYAN,
    37: efi.LIGHTGRAY,
    39: efi.LIGHTGRAY,

    90: efi.BLACK | efi.BRIGHT,
    91: efi.RED | efi.BRIGHT,
    92: efi.GREEN | efi.BRIGHT,
    93: efi.BROWN | efi.BRIGHT,
    94: efi.BLUE | efi.BRIGHT,
    95: efi.MAGENTA | efi.BRIGHT,
    96: efi.CYAN | efi.BRIGHT,
    97: efi.LIGHTGRAY | efi.BRIGHT,
};

const ANSI_BACKGROUND: Record<number, number> = {
    40: efi.BLACK,
    41: efi.RED,
    42: efi.GREEN,
    43: efi.BROWN,
    44: efi.BLUE,
    45: efi.MAGENTA,
    46: efi.CYAN,
    47: efi.LIGHTGRAY,
    49: efi.BLACK,

    100: efi.BLACK,
    101: efi.RED,
    102: efi.GREEN,
    103: efi.BROWN,
    104: efi.BLUE,
    105: efi.MAGENTA,
    106: efi.CYAN,
    107: efi.LIGHTGRAY,
};

const ESCAPE_REGEX = /\x1b\[([?0-9;]*)([A-Za-z])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1bc/g;

export class EFITerminalDriver implements TerminalDriver {
    #tty: ConnectedTTY | null = null;

    #fg = efi.LIGHTGRAY;
    #bg = efi.BLACK;

    #set_fg(color: number) {
        if (this.#fg !== color) {
            this.#fg = color;
            efi.set_color(this.#fg, this.#bg);
        }
    }

    #set_bg(color: number) {
        if (this.#bg !== color) {
            this.#bg = color;
            efi.set_color(this.#fg, this.#bg);
        }
    }

    constructor() {
        drivers.add(this);
    }

    on_connect(tty: ConnectedTTY) {
        this.#tty = tty;
    }

    write(text: string) {
        let last_index = 0;
        let match: RegExpExecArray | null;

        // parse ANSI escape sequences and apply colors
        while ((match = ESCAPE_REGEX.exec(text)) !== null) {
            const [full_match, params, command] = match;
            const index = match.index;

            // print text before the escape sequence
            if (index > last_index) {
                efi.print(text.slice(last_index, index));
            }

            if (command === "m") {
                const codes = params.split(";").map(code => parseInt(code, 10));
                for (const code of codes) {
                    if (code === 0) {
                        this.#set_fg(efi.LIGHTGRAY);
                        this.#set_bg(efi.BLACK);
                    } else if (code in ANSI_FOREGROUND) {
                        this.#set_fg(ANSI_FOREGROUND[code]);
                    } else if (code in ANSI_BACKGROUND) {
                        this.#set_bg(ANSI_BACKGROUND[code]);
                    }
                }
            }

            // unknown escape sequences are dropped

            last_index = index + full_match.length;
        }

        // print remaining text after the last escape sequence
        if (last_index < text.length) {
            efi.print(text.slice(last_index));
        }
    }

    dispose() {
        this.#tty = null;
        drivers.delete(this);
    }

    /**
     * Passes a key from EFI to the tty.
     */
    handle_key(key: string) {
        this.#tty?.receive(key);
    }

    /**
     * Passes on the real terminal's size.
     */
    resize(cols: number, rows: number) {
        this.#tty?.resize(cols, rows);
    }
}
