import {AbstractIsoThreadManager, type ThreadEntry} from "@ollieos/kernel/isothreads";
import type {FoundProgram} from "@ollieos/kernel";
import type {KernelEndpoint, RPCKernelToProgramMessage, RPCProgramToKernelMessage} from "@ollieos/kernel/rpc";
import {endpoint_from_message_port} from "@ollieos/kernel/rpc/message_port_endpoint";

/**
 * The entry bundles that threads run, as text. They are handed down to guests, as an opaque origin can't load them itself.
 */
export interface EntrySources {
    program: string;
    guest_kernel: string;
}

/**
 * Runs each program in a worker made directly by this realm. Only for realms that are already isolated from the OS's origin (e.g. a guest kernel's), as workers made this way have the origin of the realm that made them.
 * There is no frame to make them in, so programs can't have a dom or connect to services on this device.
 */
export class NestedWorkerIsoThreadManager extends AbstractIsoThreadManager {
    readonly #sources: EntrySources;

    get_unique_type_name(): string {
        return "nested_worker";
    }

    constructor(sources: EntrySources) {
        super();
        this.#sources = sources;
    }

    create_sibling(): AbstractIsoThreadManager {
        return new NestedWorkerIsoThreadManager(this.#sources);
    }

    start_guest_kernel(): {endpoint: KernelEndpoint, terminate(): void} {
        return this.#start_worker(this.#sources.guest_kernel, {sources: this.#sources});
    }

    _start(source: string, found: FoundProgram, entry: ThreadEntry): {endpoint: KernelEndpoint, terminate(): void} {
        return this.#start_worker(this.#sources.program, {source, source_url: found.code_path ?? found.metadata.name, entry});
    }

    #start_worker(entry_source: string, start_message: object): {endpoint: KernelEndpoint, terminate(): void} {
        const channel = new MessageChannel();

        const blob_url = URL.createObjectURL(new Blob([entry_source], {type: "text/javascript"}));
        const worker = new Worker(blob_url);
        URL.revokeObjectURL(blob_url);

        worker.postMessage(start_message, [channel.port2]);

        return {
            endpoint: endpoint_from_message_port<RPCKernelToProgramMessage, RPCProgramToKernelMessage>(channel.port1),
            terminate: () => {
                worker.terminate();
                channel.port1.close();
            },
        };
    }
}
