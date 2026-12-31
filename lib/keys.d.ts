/**
 * The codes terminals send for keys, as found in {@link UserspaceKeyEvent.key}. Pass a key through {@link normalise_key} before comparing it, as terminals disagree on some of them.
 *
 * @group Keys
 */
export declare const KEYS: {
    readonly up: "\u001B[A";
    readonly down: "\u001B[B";
    readonly right: "\u001B[C";
    readonly left: "\u001B[D";
    readonly home: "\u001B[H";
    readonly end: "\u001B[F";
    readonly page_up: "\u001B[5~";
    readonly page_down: "\u001B[6~";
    readonly delete: "\u001B[3~";
    readonly escape: "\u001B";
    readonly enter: "\r";
    readonly tab: "\t";
    readonly backspace: "";
    readonly f1: "\u001BOP";
    readonly f2: "\u001BOQ";
    readonly f3: "\u001BOR";
    readonly f4: "\u001BOS";
    readonly f5: "\u001B[15~";
    readonly f6: "\u001B[17~";
    readonly f7: "\u001B[18~";
    readonly f8: "\u001B[19~";
    readonly f9: "\u001B[20~";
    readonly f10: "\u001B[21~";
    readonly f11: "\u001B[23~";
    readonly f12: "\u001B[24~";
    readonly ctrl_a: "\u0001";
    readonly ctrl_c: "\u0003";
    readonly ctrl_e: "\u0005";
    readonly ctrl_k: "\v";
    readonly ctrl_s: "\u0013";
    readonly ctrl_u: "\u0015";
    readonly ctrl_w: "\u0017";
    readonly ctrl_d: "\u0004";
    readonly ctrl_l: "\f";
    readonly ctrl_backspace: "\b";
    readonly ctrl_delete: "\u001B[3;5~";
    readonly ctrl_left: "\u001B[1;5D";
    readonly ctrl_right: "\u001B[1;5C";
    readonly alt_b: "\u001Bb";
    readonly alt_d: "\u001Bd";
    readonly alt_f: "\u001Bf";
    readonly alt_backspace: "\u001B";
};
/**
 * Turns the different codes terminals send for the same key into the one in {@link KEYS}. Anything else is returned as it is.
 *
 * @group Keys
 */
export declare const normalise_key: (key: string) => string;
/**
 * Splits text from a terminal into keys, keeping the code of a special key together (e.g. "a\x1b[H" is "a" then home).
 *
 * @group Keys
 */
export declare const split_keys: (text: string) => string[];
/**
 * Works out the code a browser would give the physical key (e.g. "KeyC" for both "c" and ctrl+c). Expects a key from {@link normalise_key}.
 * Empty for keys it can't tell, such as symbols, as where those are depends on the keyboard.
 *
 * @group Keys
 */
export declare const get_key_code: (key: string) => string;
