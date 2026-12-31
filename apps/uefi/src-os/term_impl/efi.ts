import type { ConnectedTTY, TerminalDriver } from "@ollieos/kernel/term_ctl";

const drivers = new Set<EFITerminalDriver>();

import {KEYS} from "@ollieos/lib/keys";

const SCAN_CODES: Record<number, string> = {
    1: KEYS.up,
    2: KEYS.down,
    3: KEYS.right,
    4: KEYS.left,
    5: KEYS.home,
    6: KEYS.end,
    8: KEYS.delete,
    9: KEYS.page_up,
    10: KEYS.page_down,
    11: KEYS.f1,
    12: KEYS.f2,
    13: KEYS.f3,
    14: KEYS.f4,
    15: KEYS.f5,
    16: KEYS.f6,
    17: KEYS.f7,
    18: KEYS.f8,
    19: KEYS.f9,
    20: KEYS.f10,
    21: KEYS.f11,
    22: KEYS.f12,
    23: KEYS.escape,
};

// passes the key to all registered drivers, which will pass it to their tty if connected
export const dispatch_key = (key: {char: string, scancode: number}) => {
    // efi's backspace is what terminals send for ctrl+backspace
    const text = key.char === "\b" ? KEYS.backspace : key.char || SCAN_CODES[key.scancode];

    if (!text) {
        return;
    }

    for (const driver of drivers) {
        driver.handle_key(text);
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

enum ANSICommand {
    STYLE = "m",
    CURSOR_ABSOLUTE = "H",
    CURSOR_UP = "A",
    CURSOR_DOWN = "B",
    CURSOR_RIGHT = "C",
    CURSOR_LEFT = "D",
    MODE_SET = "h",
    MODE_CLEAR = "l",
    CLEAR_SCREEN = "J",
    CLEAR_LINE = "K",
    RESET = "c",
}

enum ANSIMode {
    CURSOR_VISIBLE = "?25",
    ALT_BUFFER = "?1049",
}

// TODO: store a screen grid here and update only what changes (can also have a second grid for proper alt buffer support)

export class EFITerminalDriver implements TerminalDriver {
    #tty: ConnectedTTY | null = null;

    #fg = efi.LIGHTGRAY;
    #bg = efi.BLACK;

    #bold = false;

    // there's no bold font, so bold text is drawn in the bright version of its colour
    get #drawn_fg() {
        return this.#bold ? this.#fg | efi.BRIGHT : this.#fg;
    }

    #set_fg(color: number) {
        if (this.#fg !== color) {
            this.#fg = color;
            efi.set_color(this.#drawn_fg, this.#bg);
        }
    }

    #set_bg(color: number) {
        if (this.#bg !== color) {
            this.#bg = color;
            efi.set_color(this.#drawn_fg, this.#bg);
        }
    }

    #set_fg_bg(fg: number, bg: number) {
        if (this.#fg !== fg || this.#bg !== bg) {
            this.#fg = fg;
            this.#bg = bg;
            efi.set_color(this.#drawn_fg, this.#bg);
        }
    }

    #set_bold(bold: boolean) {
        if (this.#bold !== bold) {
            this.#bold = bold;
            efi.set_color(this.#drawn_fg, this.#bg);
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

            switch ((command ?? full_match.slice(1)) as ANSICommand) {
                case ANSICommand.STYLE: {
                    const codes = params.split(";").map(code => parseInt(code, 10));
                    for (const code of codes) {
                        if (code === 0) {
                            this.#set_bold(false);
                            this.#set_fg(efi.LIGHTGRAY);
                            this.#set_bg(efi.BLACK);
                        } else if (code === 1) {
                            this.#set_bold(true);
                        } else if (code === 22) {
                            this.#set_bold(false);
                        } else if (code in ANSI_FOREGROUND) {
                            this.#set_fg(ANSI_FOREGROUND[code]);
                        } else if (code in ANSI_BACKGROUND) {
                            this.#set_bg(ANSI_BACKGROUND[code]);
                        }
                    }
                    break;
                }
                case ANSICommand.CURSOR_ABSOLUTE: {
                    const [row, col] = params.split(";").map(num => parseInt(num, 10));
                    efi.set_cursor(col - 1, row - 1);
                    break;
                }
                case ANSICommand.CURSOR_UP: {
                    const rows = parseInt(params, 10) || 1;
                    const cursor = efi.get_cursor();
                    efi.set_cursor(cursor.x, Math.max(0, cursor.y - rows));
                    break;
                }
                case ANSICommand.CURSOR_DOWN: {
                    const rows = parseInt(params, 10) || 1;
                    const cursor = efi.get_cursor();
                    efi.set_cursor(cursor.x, cursor.y + rows);
                    break;
                }
                case ANSICommand.CURSOR_RIGHT: {
                    const cols = parseInt(params, 10) || 1;
                    const cursor = efi.get_cursor();
                    efi.set_cursor(cursor.x + cols, cursor.y);
                    break;
                }
                case ANSICommand.CURSOR_LEFT: {
                    const cols = parseInt(params, 10) || 1;
                    const cursor = efi.get_cursor();
                    efi.set_cursor(Math.max(0, cursor.x - cols), cursor.y);
                    break;
                }
                case ANSICommand.MODE_SET:
                case ANSICommand.MODE_CLEAR: {
                    if (params === ANSIMode.CURSOR_VISIBLE) {
                        efi.show_cursor(command === ANSICommand.MODE_SET);
                    } else if (params === ANSIMode.ALT_BUFFER) {
                        efi.clear();
                    }
                    break;
                }
                case ANSICommand.CLEAR_SCREEN: {
                    efi.clear();
                    break;
                }
                case ANSICommand.CLEAR_LINE: {
                    const cursor = efi.get_cursor();
                    const start = params === "2" ? 0 : cursor.x;
                    efi.set_cursor(start, cursor.y);
                    efi.print(" ".repeat(Math.max(0, efi.get_size().x - start - 1)));
                    efi.set_cursor(cursor.x, cursor.y);
                    break;
                }
                case ANSICommand.RESET: {
                    this.#set_bold(false);
                    this.#set_fg_bg(efi.LIGHTGRAY, efi.BLACK);
                    efi.clear();
                    break;
                }
                default:
                    // unknown escape sequences are dropped
                    console.log(`Unknown ANSI command: ${command} with params: ${params}`);
                    break;
            }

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
