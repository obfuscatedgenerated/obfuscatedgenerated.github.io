import type {GuestSystem} from "@ollieos/kernel/hypervisor";
import * as lean from "@ollieos/distro-lean";

import {guest_setups} from "./guest_setups";

/**
 * The systems a virtual machine can be given, by the name used for a guest's install.
 */
export const guest_systems: Record<string, GuestSystem> = {
    // all of the host's programs
    host: {
        setup: guest_setups.host,
    },
    lean: {
        programs: Object.keys(lean.distro_programs),
        setup: guest_setups.lean,
    },
};
