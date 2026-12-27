import {AbstractTerminal, KeyEvent} from "../kernel/term_ctl";
import {FitAddon} from "@xterm/addon-fit";
import {ImageAddon} from "@xterm/addon-image";
import {WebLinksAddon} from "@xterm/addon-web-links";
import {IDisposable, ITerminalAddon, ITerminalOptions, Terminal} from "@xterm/xterm";

import xterm_css from "@xterm/xterm/css/xterm.css?raw";
import {notify_mirror_change} from "../kernel/rpc";
import {AbstractFileSystem} from "../kernel/filesystem";


// quotes would break the shell's parsing, and control characters would act as keys (e.g. a newline as enter)
// eslint-disable-next-line no-control-regex
const clean_name = (name: string): string => name.replace(/[\x00-\x1f\x7f'"]/g, "_");

// multiple photo.png -> photo-1.png -> photo-2.png
const find_free_path = async (fs: AbstractFileSystem, dir: string, name: string): Promise<string> => {
    const dot_index = name.lastIndexOf(".");
    const base = dot_index > 0 ? name.slice(0, dot_index) : name;
    const extension = dot_index > 0 ? name.slice(dot_index) : "";

    let path = fs.join(dir, name);
    for (let copy_number = 1; await fs.exists(path); copy_number++) {
        path = fs.join(dir, `${base}-${copy_number}${extension}`);
    }

    return path;
};

export class XTermTerminal extends AbstractTerminal {
    #xterm: Terminal;
    #disposable_onkey: IDisposable;

    #files_dropped_listener: ((files: File[]) => void) | null = null;
    #fit_observer: ResizeObserver | null = null;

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
        // TODO: sometimes has issues with large text (queue consumption not restarted properly after execution)
        // read the clipboard
        navigator.clipboard.readText().then((text) => {
            this.type_text(text);
        });
    }

    loadAddon(addon: ITerminalAddon) {
        return this.#xterm.loadAddon(addon);
    }

    open(parent: HTMLElement) {
        this.#xterm.open(parent);

        const element = this.#xterm.element!;

        // bind right click to copy/paste
        element.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            this.copy_or_paste();
        });

        // bind drag n drop events

        // xterm's own layers cover an outline on the element itself, so the hint is a layer above them
        const drop_hint = document.createElement("div");
        Object.assign(drop_hint.style, {
            position: "absolute",
            inset: "0",
            boxSizing: "border-box",
            border: "2px dashed white",
            zIndex: "100",
            display: "none",

            // lets the drag through to the terminal underneath
            pointerEvents: "none",
        });
        // keeps the hint's z-index inside the terminal, so windows still cover it
        element.style.isolation = "isolate";
        element.appendChild(drop_hint);

        const set_drop_hint = (state: "hidden" | "available" | "target") => {
            drop_hint.style.display = state === "hidden" ? "none" : "block";
            drop_hint.style.borderColor = state === "target" ? "white" : "rgba(255, 255, 255, 0.35)";
            drop_hint.style.background = state === "target" ? "rgba(255, 255, 255, 0.1)" : "none";
        };

        const can_drop = (e: DragEvent) => this.#files_dropped_listener !== null && e.dataTransfer !== null && e.dataTransfer.types.includes("Files");

        let is_target = false;
        let hide_timeout: ReturnType<typeof setTimeout> | undefined;

        // without preventDefault here, the browser never fires drop
        element.addEventListener("dragover", (e) => {
            if (can_drop(e)) {
                e.preventDefault();
                e.dataTransfer!.dropEffect = "copy";
                is_target = true;
            }
        });

        // runs after the listener above, for drags anywhere on the page
        const on_page_dragover = (e: DragEvent) => {
            // the terminal was closed
            if (!element.isConnected) {
                document.removeEventListener("dragover", on_page_dragover);
                return;
            }

            if (!can_drop(e)) {
                return;
            }

            set_drop_hint(is_target ? "target" : "available");
            is_target = false;

            // dragover repeats for as long as the drag is over the page, so when it stops the drag has ended or left
            clearTimeout(hide_timeout);
            hide_timeout = setTimeout(() => set_drop_hint("hidden"), 500);
        };
        document.addEventListener("dragover", on_page_dragover);

        element.addEventListener("drop", (e) => {
            clearTimeout(hide_timeout);
            set_drop_hint("hidden");

            if (can_drop(e)) {
                e.preventDefault();
                this.#files_dropped_listener!(Array.from(e.dataTransfer!.files));
            }
        });
    }

    focus() {
        this.#xterm.focus();
    }

    dispose() {
        this.#fit_observer?.disconnect();
        this.#xterm.dispose();
    }

    /**
     * Keeps the terminal the same size as the element it was opened in. Call this after open().
     */
    fit_to_parent() {
        const parent = this.#xterm.element!.parentElement!;
        const fit = new FitAddon();
        this.loadAddon(fit);

        const fit_if_visible = () => {
            // a hidden window has no size
            if (parent.clientWidth > 0 && parent.clientHeight > 0) {
                fit.fit();
            }
        };

        this.#fit_observer = new ResizeObserver(fit_if_visible);
        this.#fit_observer.observe(parent);
        fit_if_visible();
    }

    /**
     * Listens for the title programs set through terminal escapes. Empty when they clear it.
     * Returns a callback to remove the listener.
     */
    on_title_change(listener: (title: string) => void) {
        const disposable = this.#xterm.onTitleChange(listener);
        return () => disposable.dispose();
    }

    /**
     * Listens for files dragged and dropped onto the terminal.
     * Returns a callback to remove the listener.
     */
    on_files_dropped(listener: (files: File[]) => void): () => void {
        this.#files_dropped_listener = listener;

        return () => {
            // a newer listener may have replaced this one
            if (this.#files_dropped_listener === listener) {
                this.#files_dropped_listener = null;
            }
        };
    }

    attach_default_file_drop(fs: AbstractFileSystem) {
        return this.on_files_dropped(async (files) => {
            const clean_paths: string[] = [];

            await fs.make_dir("/tmp/drop");

            for (const file of files) {
                try {
                    const data = new Uint8Array(await file.arrayBuffer());

                    const path = await find_free_path(fs, "/tmp/drop", clean_name(file.name));
                    await fs.write_file(path, data);

                    // the shell splits on spaces and swaps in $ variables
                    clean_paths.push(/[ $]/.test(path) ? `'${path}'` : path);
                } catch (e) {
                    console.error(`Couldn't save dropped file ${file.name}:`, e);
                }
            }

            if (clean_paths.length === 0) {
                return;
            }

            this.type_text(`${clean_paths.join(" ")} `);
            this.focus();
        });
    }

    constructor(xterm_opts?: ITerminalOptions) {
        super();

        // programs end lines with "\n", which xterm would otherwise only move straight down for
        this.#xterm = new Terminal({convertEol: true, ...xterm_opts, windowOptions: {...xterm_opts?.windowOptions, pushTitle: true, popTitle: true}});
        this.#xterm.onResize((_size) => {
            notify_mirror_change(this);
        });

        // clickable links, and images in the terminal (e.g. imagine)
        this.loadAddon(new WebLinksAddon());
        this.loadAddon(new ImageAddon());

        this.resume_input_processing();
    }
}
