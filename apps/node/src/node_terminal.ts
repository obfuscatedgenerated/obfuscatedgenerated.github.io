import type { ConnectedTTY, KeyEvent, TerminalDriver } from "@ollieos/kernel/term_ctl";

export class NodeTerminalDriver implements TerminalDriver {
    #tty: ConnectedTTY | null = null;

    on_connect(tty: ConnectedTTY) {
        this.#tty = tty;
    }

    write(text: string) {
        process.stdout.write(text);
    }

    dispose() {
        this.#tty = null;
    }

    /**
     * Passes a key from stdin to the tty.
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
