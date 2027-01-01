import {AbstractIsoThreadManager, type ThreadEntry} from "@ollieos/kernel/isothreads";
import type {FoundProgram} from "@ollieos/kernel";
import type {ProcessContext} from "@ollieos/kernel/processes";
import {type KernelEndpoint, type RPCKernelToProgramMessage, type RPCProgramToKernelMessage, serialise_error} from "@ollieos/kernel/rpc";
import {endpoint_from_message_port} from "@ollieos/kernel/rpc/message_port_endpoint";
import {fetch_entry_source} from "../util/entry_source";
import {HOST_SRCDOC} from "./host";

interface HostReady {
    frame: HTMLIFrameElement;
    worker_source: string;
}

/**
 * Runs each program in its own web worker, created inside a sandboxed iframe so the worker gets an opaque origin and can't reach the OS's storage.
 * Programs allowed to connect to services on this device run in a second iframe that has that permission, as workers get their permissions from the frame they're made in.
 */
export class WebWorkerIsoThreadManager extends AbstractIsoThreadManager {
    get_unique_type_name(): string {
        return "web_worker";
    }

    readonly #worker_url: string;
    readonly #guest_kernel_url: string | undefined;
    readonly #ready: Promise<HostReady>;

    // only created once a program needs it
    #loopback_ready: Promise<HostReady> | null = null;

    #next_id = 1;

    /**
     * @param worker_url URL of the isothread worker bundle. It is fetched as text, as a sandboxed iframe can't create a worker from a URL on the os's origin.
     * @param guest_kernel_url URL of the guest kernel bundle. Without one, guest kernels run alongside the host's.
     */
    constructor(worker_url: string, guest_kernel_url?: string) {
        super();
        this.#worker_url = worker_url;
        this.#guest_kernel_url = guest_kernel_url;

        // fetched along with the rest of the os, so starting a guest never has to wait for a download
        if (guest_kernel_url !== undefined) {
            fetch_entry_source(guest_kernel_url).catch((e) => console.warn("Failed to fetch the guest kernel, so it will be tried again when a guest starts:", e));
        }
        this.#ready = this.#create_host(false);
    }

    #create_host(loopback: boolean): Promise<HostReady> {
        return Promise.all([fetch_entry_source(this.#worker_url), this.#create_host_frame(loopback)])
            .then(([worker_source, frame]) => ({frame, worker_source}));
    }

    #host(loopback: boolean): Promise<HostReady> {
        if (!loopback) {
            return this.#ready;
        }

        this.#loopback_ready ??= this.#create_host(true);
        return this.#loopback_ready;
    }

    #create_host_frame(loopback: boolean): Promise<HTMLIFrameElement> {
        return new Promise((resolve) => {
            const frame = document.createElement("iframe");

            // allow-scripts without allow-same-origin gives the frame (and its workers) an opaque origin
            frame.sandbox.add("allow-scripts");

            // the opaque origin can't be named, so it is delegated to whatever the frame holds, which is only ever our host
            if (loopback) {
                frame.allow = "loopback-network *";
            }

            frame.srcdoc = HOST_SRCDOC;
            frame.style.display = "none";

            frame.addEventListener("load", () => resolve(frame), {once: true});
            document.body.appendChild(frame);
        });
    }

    dispose(): void {
        super.dispose();

        // removing a host frame ends every worker it started
        for (const host of [this.#ready, this.#loopback_ready]) {
            host?.then(({frame}) => frame.remove()).catch(() => undefined);
        }

        this.#loopback_ready = null;
    }

    #post_to_host(loopback: boolean, message: object, transfer: Transferable[] = []): Promise<void> {
        return this.#host(loopback).then(({frame}) => {
            // the frame's origin is opaque so it can't be named, but we post to the window we created rather than one we looked up
            frame.contentWindow?.postMessage(message, "*", transfer);
        });
    }

    _start(source: string, found: FoundProgram, entry: ThreadEntry, process: ProcessContext | null, loopback = false): {endpoint: KernelEndpoint, terminate(): void} {
        const source_url = found.code_path ?? found.metadata.name;
        return this.#start_worker(loopback, async (worker_source) => ({worker_source, start_message: {source, source_url, entry}}));
    }

    start_guest_kernel(): {endpoint: KernelEndpoint, terminate(): void} | null {
        const guest_kernel_url = this.#guest_kernel_url;
        if (guest_kernel_url === undefined) {
            return null;
        }

        return this.#start_worker(false, async (program) => {
            const guest_kernel = await fetch_entry_source(guest_kernel_url);
            return {worker_source: guest_kernel, start_message: {sources: {program, guest_kernel}}};
        });
    }

    #start_worker(loopback: boolean, prepare: (program_worker_source: string) => Promise<{worker_source: string, start_message: object}>): {endpoint: KernelEndpoint, terminate(): void} {
        const id = this.#next_id++;
        const channel = new MessageChannel();

        const spawned = this.#host(loopback)
            .then(({worker_source}) => prepare(worker_source))
            .then((worker) => this.#post_to_host(loopback, {type: "spawn", id, ...worker}, [channel.port2]))
            .catch((error) => {
                // the host never came up, so answer as the program would have, or the session would wait forever
                const exit_message: RPCProgramToKernelMessage = {type: "exit", exit_code: 1, error: serialise_error(error)};
                channel.port2.postMessage(exit_message);
            });

        return {
            // messages queue on the port until the worker picks up the other end
            endpoint: endpoint_from_message_port<RPCKernelToProgramMessage, RPCProgramToKernelMessage>(channel.port1),
            terminate: () => {
                // after the spawn, or the host wouldn't know the worker yet
                void spawned.then(() => this.#post_to_host(loopback, {type: "terminate", id})).catch(() => {});
                channel.port1.close();
            },
        };
    }
}
