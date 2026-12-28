import type {GuestSystem} from "@ollieos/kernel/hypervisor";
import * as lean from "@ollieos/distro-lean";
import {core_fs_setup} from "@ollieos/programs-core/fs_setup";
import {standard_fs_setup} from "@ollieos/programs-standard/fs_setup";

/**
 * The systems a virtual machine can be given, by the name used for a guest's install.
 */
export const guest_systems: Record<string, GuestSystem> = {
    // all of the host's programs, but not the portfolio's files, as they would be downloaded again for every disk
    host: {
        setup: async (disk) => {
            await core_fs_setup(disk, null);
            await standard_fs_setup(disk);
        },
    },
    lean: {
        programs: Object.keys(lean.distro_programs),
        setup: (disk) => lean.distro_fs_setup(disk, null),
    },
};
