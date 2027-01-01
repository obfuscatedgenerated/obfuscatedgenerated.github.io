import {Kernel, type VirtualProgram} from "../index";
import type {AbstractIsoThreadManager} from "../isothreads";
import {type ProgramEndpoint, type ProgramMain, RPCShim} from "../rpc/shim";
import {type TerminalDriver, TTY} from "../term_ctl";
import type {GuestSystem} from "./index";
import type {GuestConsole, GuestHardware} from "./isolated_guest";
import {ScopedFileSystem} from "./scoped_fs";

/**
 * What a guest kernel needs that comes from its own thread, rather than the host.
 */
export interface GuestKernelOptions {
    /** Runs the guest's programs, isolated from its kernel. */
    isothread_manager: AbstractIsoThreadManager;
    /** Programs that may have no code in the guest's /bin. */
    virtual_programs: Map<string, VirtualProgram>;
    /** How to set up each of the host's guest systems, by name. Their programs come from the host. */
    guest_setups: Record<string, GuestSystem["setup"]>;
}

// shows the guest's terminal in the console the host gave it
const create_console_driver = (guest_console: GuestConsole): TerminalDriver => ({
    write: (text) => guest_console.write(text),
    focus: () => void guest_console.focus(),
    clear_selection: () => void guest_console.clear_selection(),
    copy: () => void guest_console.copy(),
    paste: () => void guest_console.paste(),
    // the host takes its console back itself
    dispose: () => undefined,
});

const run_kernel = async (hardware: GuestHardware, {isothread_manager, virtual_programs, guest_setups}: GuestKernelOptions): Promise<number> => {
    // the disk is already confined to the guest's directory by the host. this only makes a filesystem out of it
    const fs = await ScopedFileSystem.create(hardware.disk, {root: "/"});

    const term = new TTY();
    await hardware.console.connect(
        (text) => term.receive(text),
        (cols, rows) => term.resize(cols, rows)
    );
    term.connect(create_console_driver(hardware.console));

    const guest_systems: Record<string, GuestSystem> = {};
    for (const [name, programs] of Object.entries(hardware.guest_system_programs)) {
        if (Object.hasOwn(guest_setups, name)) {
            guest_systems[name] = {programs: programs ?? undefined, setup: guest_setups[name]};
        }
    }

    const kernel = new Kernel({term, fs, isothread_manager, virtual_programs, guest_systems});
    kernel.set_env_info(hardware.version, "virtual");

    await hardware.set_power_controls(() => kernel.power_off(), () => kernel.reboot());
    await hardware.end(await kernel.boot());

    return 0;
};

/**
 * Runs a guest kernel in the current realm, which must be one made for it (see {@link AbstractIsoThreadManager.start_guest_kernel}). The host is on the other side of the endpoint.
 */
export const run_guest_kernel = (endpoint: ProgramEndpoint, options: GuestKernelOptions): Promise<void> => {
    const main = (hardware: GuestHardware) => run_kernel(hardware, options);
    return new RPCShim(endpoint).run(main as unknown as ProgramMain);
};
