import {AbstractPlatformAPI, type PlatformCapability} from "../kernel/platform";

/**
 * Arguments of the "pick_files" capability. It resolves to {@link PlatformFile}[], which is empty if the user cancels.
 */
export interface PickFilesArgs {
    // default true
    multiple?: boolean;

    // same format as the accept attribute of a file input, e.g. "image/*,.txt"
    accept?: string;
}

/**
 * A file on the user's device. Also the arguments of the "save_file" capability.
 */
export interface PlatformFile {
    name: string;
    data: Uint8Array;
}

const CAPABILITIES: readonly PlatformCapability[] = [
    // neither needs privilege, as the browser asks the user which files to give, and only ever saves to their downloads
    {name: "pick_files", privileged: false},
    {name: "save_file", privileged: false},
];

// the browser needs the url for a moment after the click to start the download
const DOWNLOAD_URL_LIFETIME_MS = 60_000;

const pick_files = async ({multiple = true, accept = ""}: PickFilesArgs): Promise<PlatformFile[]> => {
    // without a recent keypress or click the browser may never open the picker, which would leave the caller waiting forever
    if (navigator.userActivation?.isActive === false) {
        throw new DOMException("The file picker can only open just after a key is pressed in the OS's own tab", "NotAllowedError");
    }

    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.accept = accept;
    input.style.display = "none";

    // some browsers don't report the choice of an input that isn't in the document
    document.body.appendChild(input);

    try {
        const files = await new Promise<File[]>((resolve) => {
            input.addEventListener("change", () => resolve(Array.from(input.files ?? [])), {once: true});
            input.addEventListener("cancel", () => resolve([]), {once: true});
            input.click();
        });

        // read here, as a File can't be sent over rpc
        return await Promise.all(files.map(async (file) => ({
            name: file.name,
            data: new Uint8Array(await file.arrayBuffer()),
        })));
    } finally {
        input.remove();
    }
};

const save_file = ({name, data}: PlatformFile): void => {
    const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>]));

    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
};

/**
 * The platform API when running in a browser.
 */
export class WebPlatformAPI extends AbstractPlatformAPI {
    get_platform_name(): string {
        return "web";
    }

    get_capabilities(): PlatformCapability[] {
        return CAPABILITIES.map((capability) => ({...capability}));
    }

    protected async _call_internal(capability_name: string, args: unknown): Promise<unknown> {
        // args come from userspace, so nothing about them is assumed
        switch (capability_name) {
            case "pick_files": {
                const {multiple, accept} = (args ?? {}) as PickFilesArgs;

                if ((multiple !== undefined && typeof multiple !== "boolean") || (accept !== undefined && typeof accept !== "string")) {
                    throw new TypeError("pick_files expects multiple to be a boolean and accept to be a string");
                }

                return await pick_files({multiple, accept});
            }
            case "save_file": {
                const {name, data} = (args ?? {}) as Partial<PlatformFile>;

                if (typeof name !== "string" || name === "" || !(data instanceof Uint8Array)) {
                    throw new TypeError("save_file expects a name and its data as a Uint8Array");
                }

                save_file({name, data});
                return undefined;
            }
            default:
                throw new Error(`Platform capability "${capability_name}" is not available on web`);
        }
    }

    protected async _open_url(url: URL): Promise<void> {
        // noopener so the opened page can't reach back into the os through window.opener
        window.open(url.toString(), "_blank", "noopener");
    }
}
