interface Timer {
    callback: () => void;
    due: number;
    repeat_interval: number | null;
}

let timer_id = 0;
const timers = new Map<number, Timer>();

export const polyfill_timers = () => {
    Object.assign(globalThis, {
        setTimeout(callback: () => void, delay: number = 0): number {
            const id = ++timer_id;
            timers.set(id, {callback, due: efi.now() + delay, repeat_interval: null});
            return id;
        },
        setInterval(callback: () => void, delay: number = 0): number {
            const id = ++timer_id;
            timers.set(id, {callback, due: efi.now() + delay, repeat_interval: delay});
            return id;
        },
        clearTimeout(id?: number | null): void {
            if (id !== undefined && id !== null) {
                timers.delete(id);
            }
        },
        clearInterval(id?: number | null): void {
            if (id !== undefined && id !== null) {
                timers.delete(id);
            }
        },
    });
};

export const run_timers = () => {
    const now = efi.now();
    for (const [id, timer] of timers) {
        if (now >= timer.due) {
            try {
                timer.callback();
            } catch (e) {
                console.log("Error in timer callback:", e);
            }
            if (timer.repeat_interval !== null) {
                timer.due = now + timer.repeat_interval;
            } else {
                timers.delete(id);
            }
        }
    }
};
