import type {AbstractFileSystem} from "../filesystem";
import type {EndReason} from "../index";
import {deserialise_error, finalise_userspace_proxy, type KernelEndpoint, RPCSession} from "../rpc";
import type {TTY} from "../term_ctl";
import {BridgedTerminalDriver} from "./bridged_term";
import type {GuestSystem} from "./index";
import type {ScopedFileSystemTarget} from "./scoped_fs";

// how long a guest gets to shut down by itself before its thread is ended for it
const POWER_OFF_TIMEOUT_MS = 5_000;

/**
 * The console of an isolated guest, which its terminal driver uses.
 */
export interface GuestConsole {
    /** Starts sending what is typed and the size. The first size is sent before this resolves. */
    connect(receive: (text: string) => void, resize: (cols: number, rows: number) => void): Promise<void>;
    write(text: string): Promise<void>;
    focus(): Promise<void>;
    clear_selection(): Promise<void>;
    copy(): Promise<void>;
    paste(): Promise<void>;
}

/**
 * Everything the kernel of an isolated guest is given. It has no other way to reach the host, so anything added here has to be safe in the hands of whoever made the disk.
 */
export interface GuestHardware {
    disk: ScopedFileSystemTarget;
    console: GuestConsole;

    /** The host's OS version. */
    version: string;

    /** The names of the programs in each of the host's guest systems, or null for all of them. The guest can make guests of its own from the same systems. */
    guest_system_programs: Record<string, string[] | null>;

    /** Called with how to stop the guest, once it can be. */
    set_power_controls(power_off: () => Promise<void>, reboot: () => Promise<void>): Promise<void>;

    /** Called with how the guest ended. */
    end(reason: EndReason): Promise<void>;
}

/**
 * A guest kernel running in a thread of its own.
 */
export interface IsolatedGuest {
    ended: Promise<EndReason>;
    power_off(): Promise<void>;
    reboot(): Promise<void>;
}

const DISK_METHODS = [
    "read_file", "write_file", "delete_file", "move_file", "set_readonly", "is_readonly",
    "list_dir", "make_dir", "delete_dir", "move_dir",
    "exists", "dir_exists",
] as const;

// unlike a program's view of a filesystem, nothing is protected: the whole disk belongs to the guest's kernel, which protects it from the guest's own programs
const create_disk_proxy = (disk: AbstractFileSystem): ScopedFileSystemTarget => {
    const proxy = Object.create(null);

    for (const method of DISK_METHODS) {
        Object.defineProperty(proxy, method, {
            value: (...args: unknown[]) => (disk[method] as (...args: unknown[]) => unknown)(...args),
            enumerable: true,
        });
    }

    Object.defineProperties(proxy, {
        is_ephemeral: { value: () => disk.is_ephemeral(), enumerable: true },
        get_home: { value: () => disk.get_home(), enumerable: true },
    });

    return finalise_userspace_proxy(proxy, {is_ephemeral: "constant", get_home: "constant"});
};

const create_console_proxy = (driver: BridgedTerminalDriver): GuestConsole => {
    const proxy = Object.create(null);
    let connected = false;

    const handle_error = (e: unknown) => console.warn("Failed to send input to a guest:", e);

    Object.defineProperties(proxy, {
        connect: {
            value: (receive: (text: string) => Promise<void>, resize: (cols: number, rows: number) => Promise<void>) => {
                if (connected) {
                    throw new Error("This console is already connected");
                }
                connected = true;

                driver.on_connect({
                    receive: (text) => void receive(text).catch(handle_error),
                    resize: (cols, rows) => void resize(cols, rows).catch(handle_error),
                });
            },
            enumerable: true,
        },
        write: { value: (text: unknown) => driver.write(String(text)), enumerable: true },
        focus: { value: () => driver.focus(), enumerable: true },
        clear_selection: { value: () => driver.clear_selection(), enumerable: true },
        copy: { value: () => driver.copy(), enumerable: true },
        paste: { value: () => driver.paste(), enumerable: true },
    });

    return finalise_userspace_proxy(proxy);
};

// it comes from the guest, so it is rebuilt from only what is expected
const check_end_reason = (reason: Partial<Record<string, unknown>> | null | undefined): EndReason => {
    if (reason?.kind === "power_off") {
        return {kind: "power_off", reboot: reason.reboot === true};
    }

    return {
        kind: "panic",
        message: String(reason?.message ?? "Unknown"),
        debug_info: reason?.debug_info === undefined ? undefined : String(reason.debug_info),
    };
};

/**
 * Runs a guest kernel in the thread started for it, until it ends. The thread is always gone by the time it has.
 * @param on_escape Called when the key to get out of a guest is pressed.
 */
export const run_isolated_guest = (
    thread: {endpoint: KernelEndpoint, terminate(): void},
    {disk, guest_console, version, guest_systems, on_escape}: {disk: AbstractFileSystem, guest_console: TTY, version: string, guest_systems: Record<string, GuestSystem>, on_escape: () => void}
): IsolatedGuest => {
    const driver = new BridgedTerminalDriver(guest_console, {on_escape});

    let controls: {power_off: () => Promise<void>, reboot: () => Promise<void>} | null = null;

    let finish!: (reason: EndReason) => void;
    const finished = new Promise<EndReason>((resolve) => {
        finish = resolve;
    });

    const session = new RPCSession(thread.endpoint, {
        // it calls end before returning, so this is only reached first if it failed
        on_exit: (_exit_code, error) => {
            const {message, stack} = error ? deserialise_error(error) : new Error("it stopped without ending");
            finish({kind: "panic", message: `Guest failed to run: ${message}`, debug_info: stack});
        },
    });

    const ended = finished.then((reason) => {
        session.dispose();
        thread.terminate();
        driver.dispose();

        return reason;
    });

    const hardware = {
        disk: create_disk_proxy(disk),
        console: create_console_proxy(driver),
        version,
        guest_system_programs: Object.fromEntries(Object.entries(guest_systems).map(([name, {programs}]) => [name, programs ? [...programs] : null])),
        set_power_controls: (power_off: () => Promise<void>, reboot: () => Promise<void>) => {
            if (typeof power_off !== "function" || typeof reboot !== "function") {
                throw new TypeError("Power controls must be functions");
            }

            controls = {power_off, reboot};
        },
        end: (reason: Partial<Record<string, unknown>>) => finish(check_end_reason(reason)),
    };

    session.start("guest kernel", hardware);

    return {
        ended,
        power_off: async () => {
            // it may be stuck, or only pretend to power off, so it isn't waited for forever
            const timer = setTimeout(() => finish({kind: "power_off", reboot: false}), controls ? POWER_OFF_TIMEOUT_MS : 0);

            controls?.power_off().catch((e) => console.warn("A guest failed to power off:", e));
            await ended;

            clearTimeout(timer);
        },
        reboot: async () => {
            await controls?.reboot();
        },
    };
};
