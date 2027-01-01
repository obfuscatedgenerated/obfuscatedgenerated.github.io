import type {GuestSystem} from "@ollieos/kernel/hypervisor";
import {distro_fs_setup as lean_fs_setup} from "@ollieos/distro-lean/fs_setup";
import {core_fs_setup} from "@ollieos/programs-core/fs_setup";
import {standard_fs_setup} from "@ollieos/programs-standard/fs_setup";

/**
 * How each system a virtual machine can be given sets up its disk. Apart from the rest of guest_systems, as the worker that virtual machines run in only needs this, and would have a copy of every program otherwise.
 */
export const guest_setups: Record<string, GuestSystem["setup"]> = {
    // not the portfolio's files, as they would be downloaded again for every disk
    host: async (disk) => {
        await core_fs_setup(disk, null);
        await standard_fs_setup(disk);
    },
    lean: (disk) => lean_fs_setup(disk, null),
};
