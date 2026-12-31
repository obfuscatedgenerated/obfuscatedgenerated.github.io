import type { ConnectedTTY, TerminalDriver } from "@ollieos/kernel/term_ctl";

const drivers = new Set<EFITerminalDriver>();

// passes the key to all registered drivers, which will pass it to their tty if connected
export const dispatch_key = (key: {char: string, scan_code: number}) => {
    for (const driver of drivers) {
        driver.handle_key(key.char);
    }
}

// passes the size to all registered drivers, which will pass it to their tty if connected
export const dispatch_resize = (cols: number, rows: number) => {
    for (const driver of drivers) {
        driver.resize(cols, rows);
    }
}

export class EFITerminalDriver implements TerminalDriver {
    #tty: ConnectedTTY | null = null;

    constructor() {
        drivers.add(this);
    }

    on_connect(tty: ConnectedTTY) {
        this.#tty = tty;
    }

    write(text: string) {
        // TODO: handle ansi
        efi.print(text);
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
