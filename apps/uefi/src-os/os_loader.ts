import {Kernel, type VirtualProgram} from "@ollieos/kernel";
import {distro_fs_setup, distro_programs} from "@ollieos/distro-lean";
import {KernelFuncs, Program, ThreadFuncs} from "@ollieos/kernel/types";
import {MemoryFS} from "./fs_impl/memory";
import {EFITerminalDriver} from "./term_impl/efi";
import {TTY} from "@ollieos/kernel/term_ctl";

import {version} from "../../../package.json";
import {EFIDiskFS} from "./fs_impl/efi_disk";

const can_save_files = (): boolean => {
    try {
        efi.write_file("/.write_test", new Uint8Array([1]));
        efi.delete("/.write_test");

        return true;
    } catch (error) {
        console.warn("Can't write to the boot disk:", error);

        return false;
    }
};

export const boot_os = async () => {
    efi.print("Booting OllieOS...\n");

    const is_persistent = can_save_files();
    const fs = is_persistent ? new EFIDiskFS() : new MemoryFS();
    await fs.wait_until_initialised();

    const builtin_programs: Record<string, Program> = {};
    const virtual_programs = new Map<string, VirtualProgram>();

    for (const [name, module] of Object.entries(distro_programs)) {
        const {kernel_funcs, threads} = module as {kernel_funcs?: KernelFuncs, threads?: ThreadFuncs};

        builtin_programs[name] = module.default;
        virtual_programs.set(name, {...module.default, kernel_funcs, threads});
    }

    // create initial files
    await distro_fs_setup(fs, builtin_programs);

    const term_driver = new EFITerminalDriver();

    const term = new TTY();
    term.connect(term_driver);

    const kernel = new Kernel({
        fs,
        term,
        virtual_programs,
    });
    kernel.set_env_info(version, "uefi");

    efi.clear();
    if (!is_persistent) {
        efi.print("Boot disk not writeable. Using temporary in-memory filesystem.\r\n\r\n");
    }

    const reason = await kernel.boot();

    if (reason.kind === "power_off") {
        if (reason.reboot) {
            efi.reboot();
        } else {
            efi.shutdown();
        }
    }
}
