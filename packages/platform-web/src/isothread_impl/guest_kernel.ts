import type {VirtualProgram} from "@ollieos/kernel";
import type {GuestSystem} from "@ollieos/kernel/hypervisor";
import {run_guest_kernel} from "@ollieos/kernel/hypervisor/guest_kernel";
import {serialise_error} from "@ollieos/kernel/rpc/marshal";
import {endpoint_from_message_port} from "@ollieos/kernel/rpc/message_port_endpoint";
import type {RPCKernelToProgramMessage, RPCProgramToKernelMessage} from "@ollieos/kernel/rpc/protocol";
import type {ProgramEndpoint} from "@ollieos/kernel/rpc/shim";
import type {KernelFuncs, Program, ThreadFuncs} from "@ollieos/kernel/types";

import {type EntrySources, NestedWorkerIsoThreadManager} from "./nested_worker";

interface GuestKernelStartMessage {
    sources: EntrySources;
}

type ProgramModules = Record<string, {default: Program, kernel_funcs?: KernelFuncs, threads?: ThreadFuncs}>;

/**
 * Makes the worker this is called in one for guest kernels. Each app has an entry that calls it, as the programs a guest can run without their code in /bin are the app's own.
 */
export const serve_guest_kernel = (programs: ProgramModules, guest_systems: Record<string, GuestSystem>) => {
    self.addEventListener("message", (event: MessageEvent<GuestKernelStartMessage>) => {
        const port = event.ports[0];
        if (!port) {
            return;
        }

        const endpoint: ProgramEndpoint = endpoint_from_message_port<RPCProgramToKernelMessage, RPCKernelToProgramMessage>(port);

        // refuse to run unless actually isolated from the os origin (opaque origins report "null")
        if (self.origin !== "null") {
            const error = new Error(`Guest kernel worker is not isolated (origin ${self.origin}), refusing to run`);
            endpoint.send({type: "exit", exit_code: 1, error: serialise_error(error)});
            return;
        }

        const virtual_programs = new Map<string, VirtualProgram>();
        for (const [name, {default: program, kernel_funcs, threads}] of Object.entries(programs)) {
            virtual_programs.set(name, {...program, kernel_funcs, threads});
        }

        void run_guest_kernel(endpoint, {
            isothread_manager: new NestedWorkerIsoThreadManager(event.data.sources),
            virtual_programs,
            guest_systems,
        });
    }, {once: true});
};
