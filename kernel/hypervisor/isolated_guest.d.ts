import type { AbstractFileSystem } from "../filesystem";
import type { EndReason } from "../index";
import { type KernelEndpoint } from "../rpc";
import type { TTY } from "../term_ctl";
import type { GuestSystem } from "./index";
import type { ScopedFileSystemTarget } from "./scoped_fs";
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
/**
 * Runs a guest kernel in the thread started for it, until it ends. The thread is always gone by the time it has.
 * @param on_escape Called when the key to get out of a guest is pressed.
 */
export declare const run_isolated_guest: (thread: {
    endpoint: KernelEndpoint;
    terminate(): void;
}, { disk, guest_console, version, guest_systems, on_escape }: {
    disk: AbstractFileSystem;
    guest_console: TTY;
    version: string;
    guest_systems: Record<string, GuestSystem>;
    on_escape: () => void;
}) => IsolatedGuest;
