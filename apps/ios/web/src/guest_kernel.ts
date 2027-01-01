// the worker that the kernels of virtual machines run in
import {distro_programs} from "@ollieos/distro-full";
import {guest_setups} from "@ollieos/distro-full/guest_setups";
import {serve_guest_kernel} from "@ollieos/platform-web/isothread_impl/guest_kernel";

import * as ios_programs from "./programs";

serve_guest_kernel(guest_setups, {...distro_programs, ...ios_programs});
