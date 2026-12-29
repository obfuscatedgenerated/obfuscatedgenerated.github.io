import type {ConnectedTTY, KeyEvent, TerminalDriver, TTY} from "../term_ctl";
import {KEYS} from "@ollieos/lib/keys";

/**
 * Options for a {@link BridgedTerminalDriver}.
 */
export interface BridgedTerminalDriverOptions {
    /**
     * Called when the escape key (Ctrl+]) is pressed, which is never passed through. Used to get out of a guest that won't stop by itself.
     */
    on_escape?: () => void;
}

// ctrl+], as telnet uses
const ESCAPE_KEY = "\x1d";

/**
 * Runs a tty on top of another, e.g. a guest kernel's console shown in the terminal of the program that started it.
 *
 * Takes over the parent's keys while connected, so the parent's own handlers (and its Ctrl+C) don't see them. Output is passed through, except for title escapes:
 * the child has its own title stack, so pushes that are never popped (e.g. from a shell killed mid-command) can't unbalance the parent's.
 */
export class BridgedTerminalDriver implements TerminalDriver {
    readonly #parent: TTY;
    #child: ConnectedTTY | null = null;

    readonly #on_escape: (() => void) | undefined;

    // undo everything registered on the parent
    readonly #cleanups: (() => void)[] = [];

    readonly #title_stack: string[] = [];
    #title = "";

    constructor(parent: TTY, options: BridgedTerminalDriverOptions = {}) {
        this.#parent = parent;
        this.#on_escape = options.on_escape;
    }

    on_connect(tty: ConnectedTTY): void {
        this.#child = tty;

        const update_size = () => tty.resize(this.#parent.cols, this.#parent.rows);
        update_size();

        this.#cleanups.push(
            this.#parent.on_resize(update_size),

            // a blocking catch-all handler, so the parent's own handlers don't see the keys too
            this.#parent.register_key_event_handler((event) => this.#receive_key(event), {block: true}),

            // the newest interrupt handler wins, so ctrl+c reaches the child rather than whatever owns the parent
            this.#parent.push_interrupt_handler(() => this.#child?.receive(KEYS.ctrl_c))
        );
    }

    #receive_key(event: KeyEvent) {
        if (event.key === ESCAPE_KEY && this.#on_escape) {
            this.#on_escape();
            return;
        }

        this.#child?.receive(event.key);
    }

    // the parent is left alone, as it is still in use
    dispose(): void {
        this.#child = null;

        for (const cleanup of this.#cleanups.splice(0)) {
            cleanup();
        }
    }

    #translate_titles(text: string): string {
        // eslint-disable-next-line no-control-regex
        return text.replace(/\x1b\[(22|23);[02]?t|\x1b\][02];([^\x07\x1b]*)(?:\x07|\x1b\\)/g, (_sequence, stack_op: string | undefined, title: string | undefined) => {
            if (stack_op === "22") {
                this.#title_stack.push(this.#title);
                return "";
            }

            if (stack_op === "23") {
                this.#title = this.#title_stack.pop() ?? "";
            } else {
                this.#title = title ?? "";
            }

            // only ever set the parent's title, never its stack
            return `\x1b]2;${this.#title}\x07`;
        });
    }

    write(text: string): Promise<void> {
        return new Promise((resolve) => {
            this.#parent.write(this.#translate_titles(text), resolve);
        });
    }

    // the screen is the parent's, so everything about it is too

    focus(): void {
        this.#parent.focus();
    }

    get_cursor_pos(): {x: number, y: number} | undefined {
        const {cursor_x, cursor_y} = this.#parent;
        return cursor_x === undefined || cursor_y === undefined ? undefined : {x: cursor_x, y: cursor_y};
    }

    get_selection(): string {
        return this.#parent.get_selection();
    }

    clear_selection(): void {
        this.#parent.clear_selection();
    }

    copy(): void {
        this.#parent.copy();
    }

    paste(): void {
        // pasted text arrives as the parent's keys, which are passed on
        this.#parent.paste();
    }

    get_custom_flag(flag: string): unknown {
        return this.#parent.get_custom_flag(flag);
    }

    set_custom_flag(flag: string, value: unknown): void {
        this.#parent.set_custom_flag(flag, value);
    }

    supports_custom_flag(flag: string): boolean {
        return this.#parent.supports_custom_flag(flag);
    }
}
