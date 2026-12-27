/**
 * Arguments of the "pick_files" capability.
 */
export interface PickFilesArgs {
    // default true
    multiple?: boolean;

    // same format as the accept attribute of a file input, e.g. "image/*,.txt". platforms that can't filter ignore it
    accept?: string;
}

/**
 * A file on the user's device.
 */
export interface PlatformFile {
    name: string;
    data: Uint8Array;
}

/**
 * Arguments of the "share" capability. At least one is needed.
 */
export interface ShareArgs {
    text?: string;
    url?: string;
    file?: PlatformFile;
}

/**
 * Arguments of the "say" capability.
 */
export interface SayArgs {
    text: string;

    // a language tag, e.g. "en-GB". default is the device's language
    language?: string;

    // 1 is normal speed, and the default
    rate?: number;
}

/**
 * Arguments of the "haptic" capability. Platforms with simpler hardware use the closest they have.
 */
export interface HapticArgs {
    // default "light"
    style?: "light" | "medium" | "heavy" | "soft" | "rigid" | "success" | "warning" | "error" | "selection";
}

/**
 * Result of the "location" capability. Distances are in metres.
 */
export interface LocationResult {
    latitude: number;
    longitude: number;
    horizontal_accuracy: number;

    // null if the device can't tell
    altitude: number | null;
}

/**
 * Result of the "battery" capability.
 */
export interface BatteryResult {
    // from 0 to 1, or null if unknown
    level: number | null;
    state: "unknown" | "unplugged" | "charging" | "full";
}

/**
 * Capabilities that mean the same thing on every platform that has them. A platform doesn't have to support any of these, but if it does, it must match what is described here, including whether it is privileged. It may return extra fields.
 *
 * Anything not listed here is specific to one platform.
 *
 * A capability is unprivileged if the user approves every use (e.g. a file picker) or it is harmless (e.g. vibration). Otherwise it is privileged.
 *
 * Errors:
 * - "NotAllowedError" if the user refused or the platform blocked it.
 * - TypeError if the arguments are wrong.
 * - The user cancelling is not an error, the result should say so instead.
 */
export interface StandardCapabilities {
    // asks the user for files, and gives an empty list if they cancel
    pick_files: {privileged: false, args: PickFilesArgs, result: PlatformFile[]};

    // gives a file to the user's device. false if they cancel, though not every platform can tell
    save_file: {privileged: false, args: PlatformFile, result: boolean};

    // opens the device's share sheet
    share: {privileged: false, args: ShareArgs, result: {completed: boolean}};

    clipboard_write: {privileged: false, args: {text: string}, result: void};

    // text is null if the clipboard has no text
    clipboard_read: {privileged: true, args: undefined, result: {text: string | null}};

    // shows a notification straight away
    notify: {privileged: false, args: {title?: string, body?: string}, result: void};

    // reads text aloud, resolving once it stops
    say: {privileged: false, args: SayArgs, result: {cancelled: boolean}};

    haptic: {privileged: false, args: HapticArgs, result: void};
    battery: {privileged: false, args: undefined, result: BatteryResult};

    // where the device is now, not followed over time
    location: {privileged: true, args: undefined, result: LocationResult};
}

/**
 * The arguments a capability takes, or unknown if it isn't a standard one.
 */
export type CapabilityArgs<Name extends string> = Name extends keyof StandardCapabilities ? StandardCapabilities[Name]["args"] : unknown;

/**
 * What a capability resolves to, or unknown if it isn't a standard one.
 */
export type CapabilityResult<Name extends string> = Name extends keyof StandardCapabilities ? StandardCapabilities[Name]["result"] : unknown;

/**
 * A standard capability, or one specific to a platform, named with its prefix (e.g. "ios.torch").
 */
export type CapabilityName = keyof StandardCapabilities | `${string}.${string}`;

/**
 * How a platform implements capabilities, checked against {@link StandardCapabilities}. Names with a prefix (e.g. "ios.torch") can be anything.
 */
export type CapabilityImplementations = {
    [Name in keyof StandardCapabilities]?: {
        privileged: StandardCapabilities[Name]["privileged"];

        // args come from userspace, so they are unknown until checked
        call(args: unknown): Promise<StandardCapabilities[Name]["result"]>;
    };
} & {
    [name: `${string}.${string}`]: {privileged: boolean, call(args: unknown): Promise<unknown>};
};
