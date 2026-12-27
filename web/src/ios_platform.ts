import {AbstractPlatformAPI, type PlatformCapability} from "ollieos/src/kernel/platform";
import type {CapabilityImplementations, PickFilesArgs, PlatformFile, ShareArgs} from "ollieos/src/kernel/platform_capabilities";
import {base64_to_bytes, bytes_to_base64} from "./programs/platform_helpers";

interface PlatformHandoff {
    token: string;
    capabilities: PlatformCapability[];
}

interface NativePlatformHandler {
    postMessage(message: unknown): Promise<unknown>;
}

declare global {
    interface Window {
        __ollieos_claim_platform?: () => PlatformHandoff | null;
        webkit?: {
            messageHandlers?: Record<string, NativePlatformHandler | undefined>;
        };
    }
}

const NATIVE_HANDLER_NAME = "ollieosPlatform";

// capabilities the native side knows by a different name to the standard one
const STANDARD_NAMES: Record<string, string> = {
    pick_file: "pick_files",
    export_file: "save_file",
};

const is_platform_file = (value: unknown): value is PlatformFile => {
    const file = value as Partial<PlatformFile> | null | undefined;
    return typeof file?.name === "string" && file.name !== "" && file.data instanceof Uint8Array;
};

/**
 * Talks to PlatformBridge in the app. The native side only accepts requests carrying the token handed over at boot,
 * which only this class holds, so programs have to go through the kernel's platform API (and its privilege checks).
 */
export class IOSPlatformAPI extends AbstractPlatformAPI {
    readonly #token: string;
    readonly #capabilities: PlatformCapability[];
    readonly #post_to_native: (message: unknown) => Promise<unknown>;

    // standard capabilities the native side does differently, so they are translated here. everything else goes straight to it
    // files are unprivileged, as ios asks the user every time
    readonly #translated: CapabilityImplementations = {
        pick_files: {
            privileged: false,
            call: async (args) => {
                const {multiple = true} = (args ?? {}) as PickFilesArgs;
                if (typeof multiple !== "boolean") {
                    throw new TypeError("pick_files expects multiple to be a boolean");
                }

                const {files} = await this.#call_native("pick_file", {multiple}) as {files: {name: string, data_base64: string}[]};
                return files.map(({name, data_base64}) => ({name, data: base64_to_bytes(data_base64)}));
            },
        },
        save_file: {
            privileged: false,
            call: async (args) => {
                if (!is_platform_file(args)) {
                    throw new TypeError("save_file expects a name and its data as a Uint8Array");
                }

                const {exported} = await this.#call_native("export_file", {name: args.name, data_base64: bytes_to_base64(args.data)}) as {exported: boolean};
                return exported;
            },
        },
        share: {
            privileged: false,
            call: async (args) => {
                const {text, url, file} = (args ?? {}) as ShareArgs;
                if (file !== undefined && !is_platform_file(file)) {
                    throw new TypeError("share expects file to have a name and its data as a Uint8Array");
                }

                const native_file = file ? {file_name: file.name, file_base64: bytes_to_base64(file.data)} : {};
                return await this.#call_native("share", {text, url, ...native_file}) as {completed: boolean};
            },
        },
    };

    /**
     * Claims the one-time handoff the app injects at document start. Must be called during boot, before any program runs.
     * @returns The platform API, or null when not running in the app (e.g. testing in a desktop browser).
     */
    static claim(): IOSPlatformAPI | null {
        const claim_handoff = window.__ollieos_claim_platform;
        const native_handler = window.webkit?.messageHandlers?.[NATIVE_HANDLER_NAME];
        if (!claim_handoff || !native_handler) {
            return null;
        }

        const handoff = claim_handoff();
        if (!handoff) {
            return null;
        }

        // bind now so patching the handler's prototype later can't intercept requests
        return new IOSPlatformAPI(handoff, native_handler.postMessage.bind(native_handler));
    }

    private constructor(handoff: PlatformHandoff, post_to_native: (message: unknown) => Promise<unknown>) {
        super();
        this.#token = handoff.token;
        this.#capabilities = handoff.capabilities.map(({name: native_name, privileged}) => {
            const name = STANDARD_NAMES[native_name] ?? native_name;
            return {name, privileged: this.#find_translated(name)?.privileged ?? privileged};
        });
        this.#post_to_native = post_to_native;
    }

    get_platform_name(): string {
        return "ios";
    }

    get_capabilities(): PlatformCapability[] {
        return this.#capabilities.map(capability => ({...capability}));
    }

    protected async _open_url(url: URL): Promise<void> {
        // the app's ui delegate opens anything outside the bundled site externally (http(s) in safari, anything else with its app)
        window.open(url.toString(), "_blank", "noopener");
    }

    protected async _call_internal(capability_name: string, args: unknown): Promise<unknown> {
        const translated = this.#find_translated(capability_name);
        return translated ? await translated.call(args) : await this.#call_native(capability_name, args);
    }

    #find_translated(capability_name: string) {
        return Object.entries(this.#translated).find(([name]) => name === capability_name)?.[1];
    }

    async #call_native(capability_name: string, args: unknown): Promise<unknown> {
        try {
            return await this.#post_to_native({
                token: this.#token,
                capability: capability_name,
                args: args ?? {},
            });
        } catch (error) {
            // the app only sends back a message, so this is how a refusal is told apart from other errors
            const message = error instanceof Error ? error.message : String(error);
            throw message.includes("not allowed for OllieOS") ? new DOMException(message, "NotAllowedError") : error;
        }
    }
}
