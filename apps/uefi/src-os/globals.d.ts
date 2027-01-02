declare const console: {
    log(...args: unknown[]): void;
    info(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    error(...args: unknown[]): void;
    debug(...args: unknown[]): void;
};

declare const performance: {
    now(): number;
    readonly timeOrigin: number;
};

declare function queueMicrotask(callback: () => void): void;
declare function btoa(data: string): string;
declare function atob(data: string): string;

declare function setTimeout(callback: (...args: any[]) => void, delay?: number): number;
declare function setInterval(callback: (...args: any[]) => void, delay?: number): number;
declare function clearTimeout(id?: number | null): void;
declare function clearInterval(id?: number | null): void;

declare class TextEncoder {
    encode(text?: string): Uint8Array<ArrayBuffer>;
}

declare class TextDecoder {
    constructor(label?: string);
    decode(bytes?: ArrayBuffer | ArrayBufferView, options?: {stream?: boolean}): string;
}

declare const efi: {
    print(text: string): void;
    clear(): void;

    set_cursor(x: number, y: number): void;
    get_cursor(): {x: number, y: number};
    show_cursor(visible: boolean): void;
    get_size(): {x: number, y: number};

    set_color(foreground: number, background: number): void;
    readonly BLACK: number;
    readonly BLUE: number;
    readonly GREEN: number;
    readonly CYAN: number;
    readonly RED: number;
    readonly MAGENTA: number;
    readonly BROWN: number;
    readonly LIGHTGRAY: number;
    readonly BRIGHT: number;

    read_key(): {char: string, scancode: number} | undefined;
    on_tick(handler: () => void): void;

    now(): number;
    shutdown(): void;
    reboot(): void;

    get_memory(): {used: number, free: number};

    read_file(path: string): Uint8Array<ArrayBuffer>;
    write_file(path: string, data: Uint8Array): void;
    delete(path: string): void;
    make_dir(path: string): void;
    list_dir(path: string): {name: string, is_dir: boolean}[];
    get_info(path: string): {is_dir: boolean, size: number} | undefined;
};

declare const native: {
    load_module(source: string, name: string): {evaluated: Promise<unknown>, exports: Record<string, unknown>};
    decode_utf8(bytes: Uint8Array): string;
    encode_utf8(text: string): Uint8Array<ArrayBuffer>;
};
