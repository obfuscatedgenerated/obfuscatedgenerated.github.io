import { AbstractTerminal, KeyEvent } from "../../kernel/term_ctl";
import { ITerminalAddon, ITerminalOptions } from "@xterm/xterm";
import { AbstractFileSystem } from "../../kernel/filesystem";
export declare class XTermTerminal extends AbstractTerminal {
    #private;
    get css(): string;
    write(data: string | Uint8Array, callback?: () => void): void;
    writeln(data: string | Uint8Array, callback?: () => void): void;
    reset(): void;
    clear(): void;
    get_selection(): string;
    clear_selection(): void;
    has_selection(): boolean;
    get cols(): number;
    get rows(): number;
    get cursor_x(): number;
    get cursor_y(): number;
    get_custom_flag(_flag: string): any;
    set_custom_flag(_flag: string, _value: any): void;
    supports_custom_flag(_flag: string): boolean;
    get input_enabled(): boolean;
    set input_enabled(enabled: boolean);
    pause_input_processing(): void;
    resume_input_processing(): void;
    protected _read_raw_key(): Promise<KeyEvent>;
    copy(): void;
    paste(): void;
    loadAddon(addon: ITerminalAddon): void;
    open(parent: HTMLElement): void;
    focus(): void;
    dispose(): void;
    /**
     * Keeps the terminal the same size as the element it was opened in. Call this after open().
     */
    fit_to_parent(): void;
    /**
     * Listens for the title programs set through terminal escapes. Empty when they clear it.
     * Returns a callback to remove the listener.
     */
    on_title_change(listener: (title: string) => void): () => void;
    /**
     * Listens for files dragged and dropped onto the terminal.
     * Returns a callback to remove the listener.
     */
    on_files_dropped(listener: (files: File[]) => void): () => void;
    attach_default_file_drop(fs: AbstractFileSystem): () => void;
    constructor(xterm_opts?: ITerminalOptions);
}
