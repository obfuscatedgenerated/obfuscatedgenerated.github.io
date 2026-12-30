declare const console: {
    log(...args: unknown[]): void;
};

declare const performance: {
    now(): number;
    readonly timeOrigin: number;
};

declare function queueMicrotask(callback: () => void): void;
declare function btoa(data: string): string;
declare function atob(data: string): string;
