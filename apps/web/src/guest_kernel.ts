// the worker that the kernels of virtual machines run in
import {guest_setups} from "@ollieos/distro-full/guest_setups";
import {serve_guest_kernel} from "@ollieos/platform-web/isothread_impl/guest_kernel";

serve_guest_kernel(guest_setups);
