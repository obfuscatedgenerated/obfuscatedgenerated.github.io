import {AbstractTerminal, KeyEvent} from "../kernel/term_ctl";
import {IDisposable, ITerminalAddon, ITerminalOptions, Terminal} from "@xterm/xterm";

import xterm_css from "@xterm/xterm/css/xterm.css?raw";
import {notify_mirror_change} from "../kernel/rpc";

export class XTermTerminal extends AbstractTerminal {
    #xterm: Terminal;
    #disposable_onkey: IDisposable;

    get css(): string {
        return xterm_css;
    }

    write(data: string | Uint8Array, callback?: () => void) {
        this.#xterm.write(data, callback);
    }

    writeln(data: string | Uint8Array, callback?: () => void) {
        this.#xterm.writeln(data, callback);
    }

    reset() {
        // writes are parsed asynchronously but reset acts immediately, so queue it behind anything already written
        // xterm's reset leaves the cursor hidden if something hid it, so show it again
        this.#xterm.write("\x1b[?25h", () => this.#xterm.reset());
    }

    clear() {
        this.#xterm.write("", () => this.#xterm.clear());
    }

    get_selection(): string {
        return this.#xterm.getSelection();
    }

    clear_selection() {
        this.#xterm.clearSelection();
    }

    has_selection(): boolean {
        return this.#xterm.hasSelection();
    }

    get cols(): number {
        return this.#xterm.cols;
    }

    get rows(): number {
        return this.#xterm.rows;
    }

    get cursor_x(): number {
        return this.#xterm.buffer.active.cursorX;
    }

    get cursor_y(): number {
        return this.#xterm.buffer.active.cursorY;
    }

    get_custom_flag(flag: string): any {
        if (flag === "reader_support") {
            return this.#xterm.options.screenReaderMode;
        }
    }

    set_custom_flag(flag: string, value: any) {
        if (flag === "reader_support") {
            this.#xterm.options.screenReaderMode = value;

            // the page's hint for screen reader users is no longer needed
            if (value) {
                document.getElementById("screenreader_hint")?.remove();
            }
        }
    }

    supports_custom_flag(flag: string): boolean {
        if (flag === "reader_support") {
            return true;
        }

        return false;
    }

    get input_enabled() {
        return this.#xterm.textarea ? !this.#xterm.textarea.disabled : false;
    }

    set input_enabled(enabled: boolean) {
        if (this.#xterm.textarea) {
            this.#xterm.textarea.disabled = !enabled;
        }
    }

    pause_input_processing() {
        this.#disposable_onkey.dispose();
    }

    resume_input_processing() {
        this.#disposable_onkey = this.#xterm.onKey(this._enqueue_key_event);
    }

    protected async _read_raw_key(): Promise<KeyEvent> {
        return new Promise((resolve) => {
            const disposable = this.#xterm.onKey((e) => {
                // dispose of this handler
                disposable.dispose();

                // resolve the promise
                resolve(e);
            });
        });
    }

    copy() {
        // copy the selected text to the clipboard
        navigator.clipboard.writeText(this.get_selection()).then(() => {
            // clear the selection
            this.clear_selection();
        });
    }

    paste() {
        if (this._kernel_has_panicked) {
            return;
        }

        // TODO: sometimes has issues with large text (queue consumption not restarted properly after execution)
        // read the clipboard
        navigator.clipboard.readText().then((text) => {
            this._simulate_typing(text);
        });
    }

    loadAddon(addon: ITerminalAddon) {
        return this.#xterm.loadAddon(addon);
    }

    open(parent: HTMLElement) {
        this.#xterm.open(parent);

        // bind right click to copy/paste
        this.#xterm.element!.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            this.copy_or_paste();
        });
    }

    focus() {
        this.#xterm.focus();
    }

    dispose() {
        this.#xterm.dispose();
    }

    /**
     * Listens for the title programs set through terminal escapes. Empty when they clear it.
     */
    on_title_change(listener: (title: string) => void) {
        this.#xterm.onTitleChange(listener);
    }

    constructor(xterm_opts?: ITerminalOptions) {
        super();

        // programs end lines with "\n", which xterm would otherwise only move straight down for
        this.#xterm = new Terminal({convertEol: true, ...xterm_opts, windowOptions: {...xterm_opts?.windowOptions, pushTitle: true, popTitle: true}});
        this.#xterm.onResize((_size) => {
            notify_mirror_change(this);
        });

        this.resume_input_processing();
    }
}
