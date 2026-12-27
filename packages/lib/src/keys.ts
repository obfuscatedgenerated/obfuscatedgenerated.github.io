/**
 * The codes terminals send for keys, as found in {@link UserspaceKeyEvent.key}. Pass a key through {@link normalise_key} before comparing it, as terminals disagree on some of them.
 *
 * @group Keys
 */
export const KEYS = {
    up: "\x1b[A",
    down: "\x1b[B",
    right: "\x1b[C",
    left: "\x1b[D",
    home: "\x1b[H",
    end: "\x1b[F",
    page_up: "\x1b[5~",
    page_down: "\x1b[6~",
    delete: "\x1b[3~",

    escape: "\x1b",
    enter: "\r",
    tab: "\t",
    backspace: "\x7f",

    f1: "\x1bOP",
    f2: "\x1bOQ",
    f3: "\x1bOR",
    f4: "\x1bOS",

    ctrl_a: "\x01",
    ctrl_c: "\x03",
    ctrl_e: "\x05",
    ctrl_k: "\x0b",
    ctrl_s: "\x13",
    ctrl_u: "\x15",
    ctrl_w: "\x17",
    ctrl_d: "\x04",
    ctrl_l: "\x0c",
    ctrl_backspace: "\b",
    ctrl_delete: "\x1b[3;5~",
    ctrl_left: "\x1b[1;5D",
    ctrl_right: "\x1b[1;5C",

    // macs send alt+b and alt+f for alt+left and alt+right
    alt_b: "\x1bb",
    alt_d: "\x1bd",
    alt_f: "\x1bf",
    alt_backspace: "\x1b\x7f",
} as const;

// other codes for the same physical key. different keys that often do the same thing (e.g. home and ctrl+a) are kept apart, as a program may want to tell them apart
const ALIASES: ReadonlyMap<string, string> = new Map([
    ["\x1bOA", KEYS.up],
    ["\x1bOB", KEYS.down],
    ["\x1bOC", KEYS.right],
    ["\x1bOD", KEYS.left],
    ["\x1bOH", KEYS.home],
    ["\x1b[1~", KEYS.home],
    ["\x1b[7~", KEYS.home],
    ["\x1bOF", KEYS.end],
    ["\x1b[4~", KEYS.end],
    ["\x1b[8~", KEYS.end],
    ["\n", KEYS.enter],
    ["\r\n", KEYS.enter],
    ["\x1b[11~", KEYS.f1],
    ["\x1b[12~", KEYS.f2],
    ["\x1b[13~", KEYS.f3],
    ["\x1b[14~", KEYS.f4],
]);

/**
 * Turns the different codes terminals send for the same key into the one in {@link KEYS}. Anything else is returned as it is.
 *
 * @group Keys
 */
export const normalise_key = (key: string): string => ALIASES.get(key) ?? key;

/**
 * Splits text from a terminal into keys, keeping the code of a special key together (e.g. "a\x1b[H" is "a" then home).
 *
 * @group Keys
 */
export const split_keys = (text: string): string[] =>
    // a special key is escape followed by [ and its parameters, by O and a letter, or by the key held with alt
    // eslint-disable-next-line no-control-regex
    text.match(/\x1b\[[0-9;]*[A-Za-z~]|\x1bO[A-Z]|\x1b[a-z\x7f]|[^]/g) ?? [];
