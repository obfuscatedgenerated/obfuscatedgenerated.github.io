import { ANSI } from "../lib/ansi";
import { mirror_source, MirrorSource, type Remote, type sync_members } from "./rpc";
export interface KeyEvent {
    key: string;
    /** The physical key, as the browser would name it (e.g. "KeyC") computed from the key. */
    code: string;
    /** @deprecated Plain-object stand-in for the old DOM event. Use `key` and `code` instead. */
    domEvent: {
        key: string;
        code: string;
    };
}
export type KeyEventHandler = (event: KeyEvent, term: TTY) => void | Promise<void>;
export interface RegisteredKeyEventIdentifier {
    key?: string;
    domEventCode?: string;
}
export interface ReadLineBuffer {
    current_line: string;
    current_index: number;
    set_current_line: (new_line: string) => void;
    set_current_index: (new_index: number) => void;
}
export type ReadLineKeyHandler = (event: KeyEvent, term: TTY, buffer: ReadLineBuffer & MirrorSource) => void | Promise<void> | boolean | Promise<boolean>;
/**
 * How the RPC layer accesses a read_line buffer's userspace proxy. The line and index are kept in step, and the setters run where they are called.
 * @hidden
 */
export declare const USERSPACE_READ_LINE_BUFFER_ANNOTATIONS: {
    readonly current_line: "mirrored";
    readonly current_index: "mirrored";
    readonly set_current_line: (this: import("../lib/read_line_buffer").ReadLineBufferSource, new_line: string) => void;
    readonly set_current_index: (this: import("../lib/read_line_buffer").ReadLineBufferSource, new_index: number) => void;
};
/**
 * Key event as seen by userspace. Plain data only, never a DOM event.
 *
 * @group Userspace
 * @category Terminal
 */
export interface UserspaceKeyEvent {
    key: string;
    code?: string;
    /**
     * @deprecated Plain-object stand-in for the old DOM event. Use `key` and `code` instead.
     */
    domEvent: {
        key: string;
        code?: string;
    };
}
/**
 * A key handler a program registers. It is called with the terminal as the program sees it.
 *
 * @group Userspace
 * @category Terminal
 */
export type UserspaceKeyEventHandler = (event: UserspaceKeyEvent, term: Remote<UserspaceTTY>) => void | Promise<void>;
/**
 * A read_line key handler a program passes. It is called with the terminal as the program sees it.
 *
 * @group Userspace
 * @category Terminal
 */
export type UserspaceReadLineKeyHandler = (event: UserspaceKeyEvent, term: Remote<UserspaceTTY>, buffer: ReadLineBuffer) => void | Promise<void> | boolean | Promise<boolean>;
export interface UserspaceKeyHandlerProps {
    keyString?: string;
    domEventCode?: string;
    block?: boolean;
}
/**
 * The terminal as seen by userspace programs.
 *
 * @group Userspace
 * @category Terminal
 */
/**
 * How the RPC layer accesses the TTY's userspace proxy: these members read synchronously, everything else goes to the kernel.
 * @hidden
 */
export declare const USERSPACE_TTY_ANNOTATIONS: {
    readonly cols: "mirrored";
    readonly rows: "mirrored";
    readonly ansi: "constant";
    readonly newline: "constant";
    readonly non_printable_regex: () => RegExp;
    readonly ansi_escape_regex: () => RegExp;
    readonly ansi_unescaped_regex: () => RegExp;
    readonly word_wrap: (text: string, width: number) => string;
};
/**
 * The userspace proxy of a TTY. Programs running in an isothread receive it as {@link Remote}<UserspaceTTY>.
 *
 * @group Userspace
 * @category Terminal
 */
export interface UserspaceTTY {
    /** @hidden */
    readonly [sync_members]?: (member: keyof typeof USERSPACE_TTY_ANNOTATIONS) => void;
    readonly cols: number;
    readonly rows: number;
    write(data: string | Uint8Array, callback?: () => void): void;
    writeln(data: string | Uint8Array, callback?: () => void): void;
    clear(): void;
    reset(): void;
    wait_for_keypress(): Promise<UserspaceKeyEvent>;
    read_line(custom_key_handlers?: {
        [key_string: string]: UserspaceReadLineKeyHandler;
    }, custom_printable_handler?: UserspaceReadLineKeyHandler): Promise<string>;
    get_text(max_length?: number): Promise<string>;
    /** @returns A function that unregisters the handler. */
    register_key_event_handler(handler: UserspaceKeyEventHandler, props: UserspaceKeyHandlerProps): () => void;
    /** @returns A function that unregisters the handler. */
    register_on_printable_key_event_handler(handler: UserspaceKeyEventHandler): () => void;
    /**
     * Ctrl+C calls the most recently pushed handler, before any key handler runs.
     * @returns A function that removes the handler.
     */
    push_interrupt_handler(handler: () => void): () => void;
    get_custom_flag(flag: string): unknown;
    set_custom_flag(flag: string, value: unknown): void;
    supports_custom_flag(flag: string): boolean;
    /** @deprecated Import `ANSI` from `ollieos/lib/ansi` instead. */
    readonly ansi: typeof ANSI;
    /** @deprecated Use "\n", as every terminal starts a new line for it. */
    readonly newline: string;
    /** @deprecated Import `non_printable_regex()` from `ollieos/lib/ansi` instead. */
    readonly non_printable_regex: RegExp;
    /** @deprecated Import `ansi_escape_regex()` from `ollieos/lib/ansi` instead. */
    readonly ansi_escape_regex: RegExp;
    /** @deprecated Import `ansi_unescaped_regex()` from `ollieos/lib/ansi` instead. */
    readonly ansi_unescaped_regex: RegExp;
    /** @deprecated Import `word_wrap()` from `ollieos/lib/ansi` instead. */
    word_wrap(text: string, width: number): string;
}
/**
 * The kernel's side of a terminal: line editing, key handlers, interrupts and size. A {@link TerminalDriver} does the actual input and output.
 *
 * To make one in a privileged program, use process.create_tty. An imported copy won't work, as the kernel doesn't recognise it.
 *
 * @group Kernel (Privileged)
 * @category Terminal
 */
export declare class TTY implements MirrorSource {
    #private;
    readonly [mirror_source]: true;
    protected _kernel_has_panicked: boolean;
    /** @deprecated Import `ANSI` from `ollieos/lib/ansi` instead. */
    get ansi(): Readonly<{
        FG: Readonly<{
            reset: string;
            black: string;
            red: string;
            green: string;
            yellow: string;
            blue: string;
            magenta: string;
            cyan: string;
            white: string;
            gray: string;
        }>;
        BG: Readonly<{
            reset: string;
            black: string;
            red: string;
            green: string;
            yellow: string;
            blue: string;
            magenta: string;
            cyan: string;
            white: string;
            gray: string;
        }>;
        STYLE: Readonly<{
            reset_all: string;
            bold: string;
            dim: string;
            no_bold_or_dim: string;
            italic: string;
            no_italic: string;
            underline: string;
            double_underline: string;
            no_underline: string;
            inverse: string;
            no_inverse: string;
            hidden: string;
            no_hidden: string;
            strikethrough: string;
            no_strikethrough: string;
            negative: string;
            positive: string;
        }>;
        CURSOR: Readonly<{
            invisible: string;
            visible: string;
        }>;
        PREFABS: Readonly<{
            program_name: string;
            error: string;
            variable_name: string;
            file_path: string;
            dir_name: string;
            secret: string;
        }>;
    }>;
    /** @deprecated Use "\n", as every terminal starts a new line for it. */
    get newline(): string;
    /** @deprecated Import `non_printable_regex()` from `ollieos/lib/ansi` instead. Returns a fresh regex on each access. */
    get non_printable_regex(): RegExp;
    /** @deprecated Import `ansi_escape_regex()` from `ollieos/lib/ansi` instead. Returns a fresh regex on each access. */
    get ansi_escape_regex(): RegExp;
    /** @deprecated Import `ansi_unescaped_regex()` from `ollieos/lib/ansi` instead. Returns a fresh regex on each access. */
    get ansi_unescaped_regex(): RegExp;
    /**
     * Connects the terminal this tty is used from. Can only be done once.
     */
    connect(driver: TerminalDriver): void;
    /**
     * Takes what the user typed, as the text a terminal sends for it. Ctrl+C interrupts here, unlike in {@link type_text}.
     */
    receive(text: string): void;
    /**
     * Sets the size. For the terminal to call when it changes.
     */
    resize(cols: number, rows: number): void;
    /**
     * Listens for the size changing.
     * @returns A function that removes the listener.
     */
    on_resize(listener: () => void): () => void;
    get cols(): number;
    get rows(): number;
    /**
     * Writes to the terminal. Both "\n" and "\r\n" start a new line, from its beginning.
     */
    write(data: string | Uint8Array, callback?: () => void): void;
    writeln(data: string | Uint8Array, callback?: () => void): void;
    /**
     * Clears the screen and scrollback, keeping the line the cursor is on.
     */
    clear(): void;
    /**
     * Clears everything, and puts the terminal back to how it started.
     */
    reset(): void;
    get_selection(): string;
    clear_selection(): void;
    has_selection(): boolean;
    copy(): void;
    paste(): void;
    focus(): void;
    /**
     * Listens for the tty being disposed.
     */
    on_dispose(listener: () => void): void;
    dispose(): void;
    get input_enabled(): boolean;
    set input_enabled(value: boolean);
    /** Undefined if the terminal can't tell. */
    get cursor_x(): number | undefined;
    /** Undefined if the terminal can't tell. */
    get cursor_y(): number | undefined;
    get_custom_flag(flag: string): any;
    set_custom_flag(flag: string, value: any): void;
    supports_custom_flag(flag: string): boolean;
    read_line: (custom_key_handlers?: {
        [key_string: string]: ReadLineKeyHandler;
    }, custom_printable_handler?: ReadLineKeyHandler) => Promise<string>;
    /**
     * Registers a key event handler.
     * Handlers with no filter run BEFORE filtered handlers.
     *
     * @param {KeyEventHandler} handler The handler to register
     * @param {{ keyString?: string, domEventCode?: string, block: boolean, high_priority: boolean }} props The properties of the handler. Key is the key as a string to filter by, domEventCode is the DOM event code to filter by. Block determines whether the event should be blocked from bubbling up to following handlers and/or the terminal display. High priority determines whether the handler should be placed at the beginning of the handler list.
     * @returns {() => () => void} A function to unregister the handler
     */
    register_key_event_handler: (handler: KeyEventHandler, props: {
        keyString?: string;
        domEventCode?: string;
        block?: boolean;
        high_priority?: boolean;
    }) => () => void;
    /**
     * Registers a handler that is called when any printable key is pressed.
     * @param handler  - The handler to register
     * @param high_priority - If true, the handler will be placed at the beginning of the handler list (cannot run before the default printable key handler)
     */
    register_on_printable_key_event_handler: (handler: KeyEventHandler, high_priority?: boolean) => () => void;
    push_interrupt_handler: (handler: () => void) => () => void;
    protected _enqueue_key_event: (e: KeyEvent) => void;
    protected _simulate_typing(text: string): void;
    type_text(text: string): void;
    wait_for_keypress: () => Promise<KeyEvent>;
    get_text: (max_length?: number) => Promise<string>;
    /** @deprecated Import `word_wrap()` from `ollieos/lib/ansi` instead. */
    word_wrap(text: string, width: number): string;
    copy_or_paste(): void;
    handle_kernel_panic: (message: string, process_info: string, debug_info?: string) => void;
    create_userspace_proxy(): UserspaceTTY;
}
/**
 * What a terminal driver can do to its tty.
 *
 * @group Kernel (Privileged)
 * @category Terminal
 */
export type ConnectedTTY = Pick<TTY, "receive" | "resize">;
/**
 * What does the input and output of a {@link TTY}, e.g. xterm on a page or an SSH connection.
 *
 * @group Kernel (Privileged)
 * @category Terminal
 */
export interface TerminalDriver {
    /** Send the tty what the user types, and the size */
    on_connect?(input: ConnectedTTY): void;
    /** Line endings are already replaced. Called without waiting for the last write to finish, so keep them in order. */
    write(text: string): void | Promise<void>;
    dispose(): void;
    focus?(): void;
    get_cursor_pos?(): {
        x: number;
        y: number;
    } | undefined;
    get_selection?(): string;
    clear_selection?(): void;
    copy?(): void;
    paste?(): void;
    get_custom_flag?(flag: string): any;
    set_custom_flag?(flag: string, value: any): void;
    supports_custom_flag?(flag: string): boolean;
}
/** @deprecated Use {@link UserspaceTTY} */
export type UserspaceTerminal = UserspaceTTY;
