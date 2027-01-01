// the worker that the kernels of virtual machines run in
import {distro_programs, guest_systems} from "@ollieos/distro-full";
import {serve_guest_kernel} from "@ollieos/platform-web/isothread_impl/guest_kernel";

serve_guest_kernel(distro_programs, guest_systems);
