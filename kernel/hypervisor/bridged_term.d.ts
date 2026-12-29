import type { ConnectedTTY, TerminalDriver, TTY } from "../term_ctl";
/**
 * Options for a {@link BridgedTerminalDriver}.
 */
export interface BridgedTerminalDriverOptions {
    /**
     * Called when the escape key (Ctrl+]) is pressed, which is never passed through. Used to get out of a guest that won't stop by itself.
     */
    on_escape?: () => void;
}
/**
 * Runs a tty on top of another, e.g. a guest kernel's console shown in the terminal of the program that started it.
 *
 * Takes over the parent's keys while connected, so the parent's own handlers (and its Ctrl+C) don't see them. Output is passed through, except for title escapes:
 * the child has its own title stack, so pushes that are never popped (e.g. from a shell killed mid-command) can't unbalance the parent's.
 */
export declare class BridgedTerminalDriver implements TerminalDriver {
    #private;
    constructor(parent: TTY, options?: BridgedTerminalDriverOptions);
    on_connect(tty: ConnectedTTY): void;
    dispose(): void;
    write(text: string): Promise<void>;
    focus(): void;
    get_cursor_pos(): {
        x: number;
        y: number;
    } | undefined;
    get_selection(): string;
    clear_selection(): void;
    copy(): void;
    paste(): void;
    get_custom_flag(flag: string): unknown;
    set_custom_flag(flag: string, value: unknown): void;
    supports_custom_flag(flag: string): boolean;
}
