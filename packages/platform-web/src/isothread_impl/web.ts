import {AbstractIsoThreadManager, type ThreadEntry} from "@ollieos/kernel/isothreads";
import type {FoundProgram} from "@ollieos/kernel";
import type {ProcessContext} from "@ollieos/kernel/processes";
import type {KernelEndpoint} from "@ollieos/kernel/rpc";
import {WebWorkerIsoThreadManager} from "./web_worker";
import {WebFrameIsoThreadManager} from "./web_frame";

/**
 * Isothreads for the web: programs run in a worker unless they declare needs_dom, in which case they run in a frame.
 */
export class WebIsoThreadManager extends AbstractIsoThreadManager {
    get_unique_type_name(): string {
        return "web";
    }

    readonly #entry_url: string;
    readonly #guest_kernel_url: string | undefined;
    readonly #workers: WebWorkerIsoThreadManager;
    readonly #frames: WebFrameIsoThreadManager;

    /**
     * @param entry_url URL of the isothread entry bundle, which both workers and frames run.
     * @param guest_kernel_url URL of the guest kernel bundle. Without one, guest kernels run alongside the host's.
     */
    constructor(entry_url: string, guest_kernel_url?: string) {
        super();
        this.#entry_url = entry_url;
        this.#guest_kernel_url = guest_kernel_url;
        this.#workers = new WebWorkerIsoThreadManager(entry_url, guest_kernel_url);
        this.#frames = new WebFrameIsoThreadManager(entry_url);
    }

    dispose(): void {
        // threads started through this manager are tracked here, so terminate them before the inner managers take their hosts down
        super.dispose();
        this.#workers.dispose();
        this.#frames.dispose();
    }

    create_sibling(): AbstractIsoThreadManager {
        // its own host frame, so its workers share nothing with this manager's
        return new WebIsoThreadManager(this.#entry_url, this.#guest_kernel_url);
    }

    start_guest_kernel(): {endpoint: KernelEndpoint, terminate(): void} | null {
        return this.#workers.start_guest_kernel();
    }

    _start(source: string, found: FoundProgram, entry: ThreadEntry, process: ProcessContext | null, loopback = false): {endpoint: KernelEndpoint, terminate(): void} {
        const {metadata} = found;

        // only main needs the dom: completions always get a worker, which keeps them off the page's thread
        const wants_frame = entry === "main" && metadata.space !== "kernel" && metadata.needs_dom === true;

        return wants_frame
            ? this.#frames._start(source, found, entry, process, loopback)
            : this.#workers._start(source, found, entry, null, loopback);
    }
}
