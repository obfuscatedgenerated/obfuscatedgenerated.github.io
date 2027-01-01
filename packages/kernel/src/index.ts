import {AbstractFileSystem, PRIVATE_STORAGE_ROOT, type UserspaceFileSystem} from "./filesystem";

import {AbstractWindowManager, UserspaceWindowManager} from "./windowing";
import {AbstractNetworkManager, UserspaceNetworkManager} from "./network";
import {AbstractPlatformAPI, UserspacePlatformAPI} from "./platform";
import {
    IPCManager,
    KERNEL_FAKE_PID,
    ProcessContext,
    ProcessManager,
    UserspaceIPCManager, UserspaceOtherProcessContext, UserspaceProcessContext,
    UserspaceProcessManager,
    UserspaceSpawnedProcessContext
} from "./processes";
import {AbstractShell, create_shell_rpc_proxy, unwrap_shell, ParentShell} from "./abstract_shell";
import {
    CompletionData,
    CompletionRequest,
    CompletionGenerator, KernelFuncData,
    KernelFuncs,
    Program,
    ProgramMain,
    ProgramMainData,
    ProgramMetadata, RequestKernelFunc,
    ThreadData,
    ThreadFuncs
} from "./types";

import {type TTY} from "./term_ctl";

import semver_validate from "semver/functions/valid";
import semver_compare from "semver/functions/compare"
import {sdk} from "./program_sdk";
import {as_remote, finalise_userspace_proxy, type remote_as_declared, type sync_members} from "./rpc";
import {collect_completions} from "@ollieos/lib/completions";
import {LEGACY_PACKAGE_BACKUP_ROOT, MIGRATION_PATH, type MigrationState} from "@ollieos/lib/pkg_migration";
import {AbstractIsoThreadManager} from "./isothreads";
import {import_module_source} from "@ollieos/lib/module_source";
import {LoopbackIsoThreadManager} from "./isothreads/loopback";
import {type DiskInfo, type GuestSpec, type GuestSystem, Hypervisor, type UserspaceGuest} from "./hypervisor";

const CURRENT_API_COMPAT = "3.0.0";

/**
 * Result of a spawned process.
 * @property process The {@link ProcessContext} of the spawned process.
 * @property completion A promise that resolves to the exit code of the process. Note that the program has already started executing by the time this promise is returned. Awaiting it is not necessary to start execution.
 *
 * @group Kernel (Privileged)
 * @category Kernel
 */
export interface SpawnResult {
    process: ProcessContext;
    completion: Promise<number>;
}

/**
 * How the RPC layer accesses a spawn result's userspace proxy: these members read synchronously, everything else goes to the kernel.
 * @hidden
 */
export const USERSPACE_SPAWN_RESULT_ANNOTATIONS = {
    process: "eager_handle",
} as const;

/**
 * Result of a process spawned by a userspace program.
 * @property process The spawned process. You are responsible for killing it on an error or after execution.
 * @property completion A promise that resolves to the exit code of the process. Note that the program has already started executing by the time this promise is returned. Awaiting it is not necessary to start execution.
 *
 * @group Userspace
 * @category Kernel
 */
export interface UserspaceSpawnResult {
    /** @hidden */
    readonly [sync_members]?: (member: keyof typeof USERSPACE_SPAWN_RESULT_ANNOTATIONS) => void;
    readonly process: UserspaceSpawnedProcessContext;
    readonly completion: Promise<number>;
}

const create_spawn_result_proxy = (result: SpawnResult): UserspaceSpawnResult => {
    const proxy = Object.create(null);
    const process_proxy = result.process.create_userspace_proxy_as_spawned_process();

    Object.defineProperties(proxy, {
        process: { get: () => process_proxy, enumerable: true },
        completion: { get: () => result.completion, enumerable: true },
    });

    return finalise_userspace_proxy(proxy, USERSPACE_SPAWN_RESULT_ANNOTATIONS);
};

/**
 * How the RPC layer accesses the kernel's userspace proxy: these members read synchronously, everything else goes to the kernel.
 * @hidden
 */
export const USERSPACE_KERNEL_ANNOTATIONS = {
    privileged: "constant",
    get_fs: "eager_handle",
    get_window_manager: "eager_handle",
    has_window_manager: "constant",
    get_network_manager: "eager_handle",
    has_network_manager: "constant",
    get_platform: "eager_handle",
    has_platform: "constant",
    get_process_manager: "eager_handle",
    get_ipc: "eager_handle",
    has_isothread_manager: "constant",
    get_isothread_manager_unique_type_name: "constant",
    get_env_info: "constant",
} as const;

/**
 * A program as listed by the kernel.
 * @property supported Whether everything the program needs is available here. It can't be spawned if not.
 *
 * @group Userspace
 * @category Kernel
 */
export interface ListedProgram {
    name: string;
    metadata: ProgramMetadata;
    builtin: boolean;
    supported: boolean;
}

/**
 * Interface for interacting with the kernel from userspace.
 *
 * For the privileged API, see {@link Kernel}.
 *
 * @group Userspace
 * @category Kernel
 */
export interface UserspaceKernel<F extends KernelFuncs = KernelFuncs> {
    /** @hidden */
    readonly [sync_members]?: (member: keyof typeof USERSPACE_KERNEL_ANNOTATIONS) => void;
    /** @hidden */
    readonly [remote_as_declared]?: (member: "request_kernel_func") => void;
    /**
     * Whether this kernel interface has privileged access (false for UserspaceKernel interface).
     */
    readonly privileged: boolean;

    /**
     * Access the chosen {@link UserspaceFileSystem} for this kernel.
     */
    get_fs(): UserspaceFileSystem;

    /**
     * Access the chosen {@link UserspaceWindowManager} for this kernel, if any.
     */
    get_window_manager(): UserspaceWindowManager | null;

    /**
     * Determine if a window manager is present.
     */
    has_window_manager(): boolean;

    /**
     * Access the chosen {@link UserspaceNetworkManager} for this kernel, if any.
     */
    get_network_manager(): UserspaceNetworkManager | null;

    /**
     * Determine if a network manager is present.
     */
    has_network_manager(): boolean;

    /**
     * Access the {@link UserspacePlatformAPI} for this kernel, if any.
     */
    get_platform(): UserspacePlatformAPI | null;

    /**
     * Determine if a platform API is present.
     */
    has_platform(): boolean;

    /**
     * Access the {@link UserspaceProcessManager} for this kernel.
     */
    get_process_manager(): UserspaceProcessManager;

    /**
     * Access the {@link UserspaceIPCManager} for this kernel.
     */
    get_ipc(): UserspaceIPCManager;

    has_isothread_manager(): boolean;
    get_isothread_manager_unique_type_name(): string | null;

    /**
     * Access the version and environment info assigned to this kernel.
     */
    get_env_info(): {version: string, env: string};

    /**
     * Spawn a new process.
     * @param cmd_or_line_parse Either a command string or a pre-parsed command line to execute.
     * @param explicit_args Ignored if cmd_or_line_parse is a {@link ParsedCommandLine}. Otherwise, the explicit arguments to pass to the command.
     * @param shell The shell that is spawning this process, if any.
     * @returns A {@link UserspaceSpawnResult} containing the process and a promise for its completion. You are responsible for terminating the process on an error or after execution.
     */
    spawn(cmd_or_line_parse: string | ParsedCommandLine, explicit_args?: string[], shell?: AbstractShell | ParentShell): Promise<UserspaceSpawnResult>;

    /**
     * Finds a program by name in the program directories, or by path (relative to the process's working directory) if the name contains a "/".
     */
    find_program(name: string): Promise<{code_path?: string, metadata: ProgramMetadata} | null>;
    list_programs(): Promise<ListedProgram[]>;

    /**
     * Runs a program's tab completion. Isolated programs complete in their own thread, so their code never loads in the caller's realm.
     * @returns The completions, or null to fall back to default completion.
     */
    complete(name: string, data: CompletionRequest): Promise<string[] | null>;

    /**
     * Creates a guest kernel (a virtual machine) owned by the calling program, with a named disk kept in the program's private storage. It is powered off when the program exits.
     * Rejects with a "NotAllowedError" for a program without private storage (one run from outside /bin and /usr/bin).
     */
    create_guest(spec: GuestSpec): Promise<UserspaceGuest>;

    /**
     * Lists the calling program's disks, made by {@link create_guest}.
     * Rejects with a "NotAllowedError" for a program without private storage.
     */
    list_disks(): Promise<DiskInfo[]>;

    /**
     * Deletes one of the calling program's disks and everything on it.
     * Rejects with a "NotAllowedError" for a program without private storage, or an "InUseError" if a guest is running on the disk.
     * @returns Whether there was a disk of that name to delete.
     */
    delete_disk(name: string): Promise<boolean>;

    /**
     * Requests that one of the calling program's own kernel functions runs in kernel space. Rejects with a "NotAllowedError" if not granted, or a "KernelFuncNotFoundError" if the function is not defined in the program's kernel_funcs object.
     */
    request_kernel_func: RequestKernelFunc<F>;

    get_memory_usage(): {used: number | null, limit: number | null};
}

/**
 * Parsed command line structure.
 * @property command The command (program name) to execute.
 * @property args The arguments to pass to the command, trimmed and with any substitutions applied (e.g. variables).
 * @property unsubbed_args The arguments to pass to the command, trimmed but without any substitutions applied.
 * @property raw_parts The raw parts of the command line, including the command and all unparsed but split arguments, without trimming or substitutions applied.
 * @property run_in_bg Whether the command is to be run in the background.
 *
 * @group Userspace
 * @category Kernel
 */
export interface ParsedCommandLine {
    command: string;
    args: string[];
    unsubbed_args: string[];
    raw_parts: string[];
    run_in_bg: boolean;
}

/**
 * What a privilege request asks for, so the privilege agent can describe it accurately:
 * - kernel: running a program in kernel space, with full access to the kernel
 * - kernel_func: running one of a program's kernel functions in kernel space
 * - loopback: letting a program connect to services on this device
 * - confirm: confirming an action for a program, e.g. opening a URL in another application
 *
 * @group Userspace
 * @category Kernel
 */
export type PrivilegeRequestKind = "kernel" | "kernel_func" | "loopback" | "confirm";

/**
 * What the kernel sends a privilege agent over its channel. For kernel and kernel_func requests, the reason comes from the program; for the others, the kernel wrote it.
 * Older agents that don't know about kinds treat every request as a kernel request.
 *
 * @group Userspace
 * @category Kernel
 */
export interface PrivilegeAgentRequest {
    process: UserspaceOtherProcessContext;
    reason: string;
    kind: PrivilegeRequestKind;
}

interface EnqueuedPrivilegeRequest {
    reason: string;
    kind: PrivilegeRequestKind;
    process: ProcessContext;
    resolve: (value: boolean) => void;
}

// TODO: make it a class property if adding custom PATH support
const PROGRAM_SEARCH_DIRS: { dir: string, builtin: boolean }[] = [
    { dir: "/bin", builtin: true },
    { dir: "/usr/bin", builtin: false },
];

export interface FoundProgram {
    code_path: string | null;
    metadata: ProgramMetadata;

    // how the program is named to the user, e.g. in permission prompts. a program run by path shows the path too, as any file can claim any name
    display_name: string;
}

export interface ProgramCode {
    main: ProgramMain;
    completion?: CompletionGenerator;
    kernel_funcs?: KernelFuncs;
    threads?: ThreadFuncs;
}

export type VirtualProgram = Program & Pick<ProgramCode, "kernel_funcs" | "threads">;

interface SpawnedCode {
    found: FoundProgram;

    // kernelspace programs already have this, isothreaded ones import it on their first request
    code: Promise<ProgramCode> | null;

    // userspace programs store source code to then load program again in kernelspace if a kernel_func is successfully requested
    source: string | null;

    // set when a trusted spawner started the process with start_privileged, so its kernel funcs run without asking
    kernel_funcs_granted: boolean;

    // set when the program asked to connect to services on this device and was allowed, so its isothreads (main and threads) can
    loopback_granted: boolean;
}

// programs in an isothread can't instanceof these, so they are told apart by name, which is what survives rpc
class NotAllowedError extends Error {
    constructor(reason: string) {
        super(`Request denied: ${reason}`);
        this.name = "NotAllowedError";
    }
}

class ThreadNotFoundError extends Error {
    constructor(thread_name: string) {
        super(`Thread function ${thread_name} not found`);
        this.name = "ThreadNotFoundError";
    }
}

class KernelFuncNotFoundError extends Error {
    constructor(func_name: string) {
        super(`Kernel function ${func_name} not found`);
        this.name = "KernelFuncNotFoundError";
    }
}

/**
 * Where program code is evaluated. Only kernelspace exists until isothreads are implemented; an isothread host will be added as another kind.
 */
export type ProgramCodeHost = { readonly kind: "kernel" };

export const KERNEL_HOST: ProgramCodeHost = Object.freeze({ kind: "kernel" });

export interface EndReasonPower {
    kind: "power_off";
    reboot: boolean;
}

export interface EndReasonPanic {
    kind: "panic";
    message: string;
    debug_info?: string;
}

export type EndReason = EndReasonPower | EndReasonPanic;

// header stores program metadata in a js comment wrapped in <ollieos> tags, so it can be read without executing the code
export const HEADER_REGEX = /^\s*(?:\/\*|\/\/)\s*<ollieos>([^]*?)<\/ollieos>/i;
export const parse_header = (code: string): ProgramMetadata | null => {
    const match = code.match(HEADER_REGEX);
    if (!match) {
        return null;
    }

    const json = match[1].trim();
    try {
        const parsed = JSON.parse(json);
        if (typeof parsed !== "object" || parsed === null) {
            console.error("Program header JSON is not an object:", parsed);
            return null;
        }

        // TODO: should it check here? or just let it fail in usages (which it hopefully should already do)
        return parsed as ProgramMetadata;
    } catch (e) {
        console.error("Failed to parse program header JSON:", e);
        return null;
    }
}

export const read_program_json_metadata = async (fs: AbstractFileSystem, code_path: string): Promise<ProgramMetadata | null> => {
    const metadata_path = code_path.replace(/\.js$/, ".json");
    if (await fs.exists(metadata_path)) {
        try {
            const metadata_str = await fs.read_file(metadata_path) as string;
            const metadata = JSON.parse(metadata_str);

            if (typeof metadata !== "object" || metadata === null) {
                console.error("Program metadata JSON is not an object:", metadata);
                return null;
            }

            return metadata as ProgramMetadata;
        } catch (e) {
            console.error("Failed to parse program metadata JSON:", e);
            return null;
        }
    }

    return null;
}

// first checks for a built in header, if not looks for a .json file next to the code, if not returns null
export const get_program_metadata = async (fs: AbstractFileSystem, code_path: string): Promise<ProgramMetadata | null> => {
    const code = await fs.read_file(code_path) as string;
    const header_metadata = parse_header(code);

    if (header_metadata) {
        return header_metadata;
    }

    const json_metadata = await read_program_json_metadata(fs, code_path);
    if (json_metadata) {
        return json_metadata;
    }

    console.warn(`No metadata found for program at ${code_path}`);
    return null;
}

/**
 * Interface for interacting with the kernel.
 *
 * For the userspace API, see {@link UserspaceKernel}.
 *
 * @group Kernel (Privileged)
 * @category Kernel
 */
export class Kernel {
    readonly #term: TTY;
    readonly #process_manager: ProcessManager;
    readonly #fs: AbstractFileSystem;
    readonly #wm: AbstractWindowManager | null = null;
    readonly #net_manager: AbstractNetworkManager | null = null;
    readonly #platform: AbstractPlatformAPI | null = null;

    // loopback itm is the fallback as types now rely on rpc existing
    readonly #isothread_manager: AbstractIsoThreadManager = new LoopbackIsoThreadManager();
    #isothread_manager_is_real = false;

    #disposed = false;

    readonly #hypervisor: Hypervisor;

    #panicked = false;

    #mark_ended: (reason: EndReason) => void;
    #ended = new Promise<EndReason>((resolve) => {
        this.#mark_ended = resolve;
    });

    #powering_off = false;
    #is_reboot = false;

    #env_info = {
        version: "unknown",
        env: "unknown"
    };

    // TODO: unused?
    #init_program_name: string | null = null;

    // pid -> spawned code, used for resolving kernel_func requests
    readonly #spawned_code = new Map<number, SpawnedCode>();

    /**
     * Whether this kernel interface has privileged access (always true for Kernel class).
     */
    get privileged(): boolean {
        return true;
    }

    /**
     * Whether the kernel has panicked.
     */
    get panicked(): boolean {
        return this.#panicked;
    }

    /**
     * Access the chosen {@link AbstractFileSystem} implementation for this kernel.
     */
    get_fs(): AbstractFileSystem {
        return this.#fs;
    }

    /**
     * Access the chosen {@link AbstractWindowManager} implementation for this kernel, if any.
     */
    get_window_manager(): AbstractWindowManager | null {
        return this.#wm;
    }

    /**
     * Determine if a window manager is present.
     */
    has_window_manager(): boolean {
        return this.#wm !== null;
    }

    /**
     * Access the chosen {@link AbstractNetworkManager} implementation for this kernel, if any.
     */
    get_network_manager(): AbstractNetworkManager | null {
        return this.#net_manager;
    }

    /**
     * Determine if a network manager is present.
     */
    has_network_manager(): boolean {
        return this.#net_manager !== null;
    }

    /**
     * Access the chosen {@link AbstractPlatformAPI} implementation for this kernel, if any.
     */
    get_platform(): AbstractPlatformAPI | null {
        return this.#platform;
    }

    /**
     * Determine if a platform API is present.
     */
    has_platform(): boolean {
        return this.#platform !== null;
    }

    /**
     * Access the {@link ProcessManager} for this kernel.
     */
    get_process_manager(): ProcessManager {
        return this.#process_manager;
    }

    /**
     * Access the {@link IPCManager} for this kernel.
     */
    get_ipc(): IPCManager {
        return this.#process_manager.ipc_manager;
    }

    /**
     * Who a process's program is, as far as the kernel can vouch: the path it was loaded from, relative to the root and without .js (e.g. "usr/bin/vm"), for programs in a directory userspace can't write (/bin and /usr/bin).
     * Null for anything else (e.g. a program run from the user's files), as anything able to rewrite it could pose as it. The program never says who it is itself, so this can't be claimed.
     */
    get_program_identity(process: ProcessContext): string | null {
        const spawned = this.#spawned_code.get(process.pid);
        if (!spawned) {
            return null;
        }

        const {code_path, metadata} = spawned.found;

        // a builtin only the kernel holds (e.g. on platforms without builtin files) still has its place in /bin
        if (code_path === null) {
            return `bin/${metadata.name}`;
        }

        for (const { dir } of PROGRAM_SEARCH_DIRS) {
            if (code_path.startsWith(`${dir}/`) && code_path.endsWith(".js")) {
                return code_path.slice(1, -".js".length);
            }
        }

        return null;
    }

    /**
     * The directory of a process's private storage, named after its program's identity (e.g. /var/lib/private/usr/bin/vm). Null for a program the kernel can't vouch for (see {@link Kernel.get_program_identity}).
     */
    get_private_storage_path(process: ProcessContext): string | null {
        const identity = this.get_program_identity(process);
        return identity === null ? null : `${PRIVATE_STORAGE_ROOT}/${identity}`;
    }

    /**
     * Access the {@link Hypervisor}, which runs guest kernels for processes.
     */
    get_hypervisor(): Hypervisor {
        return this.#hypervisor;
    }

    get_isothread_manager(): AbstractIsoThreadManager | null {
        if (!this.#isothread_manager_is_real) {
            return null;
        }
        return this.#isothread_manager;
    }

    has_isothread_manager(): boolean {
        return this.#isothread_manager_is_real && this.#isothread_manager !== null;
    }

    /**
     * Access the version and environment info assigned to this kernel.
     */
    get_env_info(): {version: string, env: string} {
        return {...this.#env_info};
    }

    /**
     * Assign version and environment info to this kernel.
     * @param version The version of OllieOS running.
     * @param env Custom string representing the environment OllieOS is running in (i.e. "web", "node", etc).
     */
    set_env_info(version: string, env: string) {
        this.#env_info.version = version;
        this.#env_info.env = env;
    }

    /**
     * Finds a program by name in the program directories, or by path if the name contains a "/". As on Linux, the working directory is never searched for a bare name, so a file there can't stand in for a real program.
     * @param cwd The directory a relative path is resolved from.
     */
    async find_program(name: string, cwd = "/"): Promise<FoundProgram | null> {
        if (name.includes("/")) {
            return await this.#find_program_by_path(name, cwd);
        }

        // names are single path segments, so they can never escape the search directories
        if (name === "" || name === "." || name === "..") {
            return null;
        }

        for (const { dir } of PROGRAM_SEARCH_DIRS) {
            const found = await this.#find_program_in_dir(dir, name);
            if (found) {
                return found;
            }
        }

        return null;
    }

    async #find_program_in_dir(dir: string, name: string): Promise<FoundProgram | null> {
        const fs = this.get_fs();
        const code_path = `${dir}/${name}.js`;

        // virtual programs have no code file to read a header from, only a .json
        const has_code_file = await fs.exists(code_path);
        const metadata = has_code_file ? await get_program_metadata(fs, code_path) : await read_program_json_metadata(fs, code_path);

        return metadata && {code_path: has_code_file ? code_path : null, metadata, display_name: metadata.name};
    }

    // a program run by path, not a builtin
    async #find_program_by_path(path: string, cwd: string): Promise<FoundProgram | null> {
        const fs = this.get_fs();

        const base_path = fs.absolute(path.replace(/\.js$/, ""), cwd);
        const code_path = `${base_path}.js`;

        if (!(await fs.exists(code_path))) {
            return null;
        }

        const metadata = await get_program_metadata(fs, code_path);
        if (!metadata) {
            return null;
        }

        return {code_path, metadata, display_name: base_path.slice(1)};
    }

    /**
     * What a program needs that isn't available here, described for the user. Empty if it can run.
     */
    #get_missing_requirements(metadata: ProgramMetadata): string[] {
        const missing: string[] = [];

        // frames come from the isothread manager, and are shown in windows
        if (metadata.space !== "kernel" && metadata.needs_dom === true) {
            if (!this.#isothread_manager_is_real) {
                missing.push("an isothread manager that provides frames");
            }

            if (!this.has_window_manager()) {
                missing.push("a window manager");
            }
        }

        // metadata is read from a file, so it may not match its type
        if (Array.isArray(metadata.requires_capabilities)) {
            for (const capability of metadata.requires_capabilities) {
                if (!this.#platform?.supports(capability)) {
                    missing.push(capability);
                }
            }
        }

        return missing;
    }

    async list_programs(): Promise<ListedProgram[]> {
        const fs = this.get_fs();

        const programs: ListedProgram[] = [];
        const seen_names = new Set<string>();

        // TODO: this now reads every program file which is slow, should add a cache. how to invalidate? hash or add timestamps?

        // one directory at a time, as a program in an earlier one hides any of the same name in a later one
        for (const { dir, builtin } of PROGRAM_SEARCH_DIRS) {
            if (!(await fs.dir_exists(dir))) {
                continue;
            }

            // a program can have a .js, a .json or both, so the set stops it being listed twice
            const files = (await fs.list_dir(dir)).filter((file) => /\.(js|json)$/.test(file));
            const names = [...new Set(files.map((file) => file.replace(/\.(js|json)$/, "")))]
                .filter((name) => !seen_names.has(name));

            const found = await Promise.all(names.map(async (name): Promise<ListedProgram | null> => {
                const program = await this.#find_program_in_dir(dir, name);
                return program && {name, metadata: program.metadata, builtin, supported: this.#get_missing_requirements(program.metadata).length === 0};
            }));

            for (const program of found) {
                if (program) {
                    programs.push(program);
                    seen_names.add(program.name);
                }
            }
        }

        return programs;
    }

    #virtual_programs: Map<string, VirtualProgram> = new Map();

    /**
     * Runs a program's tab completion. Programs that would be isothreaded when spawned also complete in an isothread, so their code never loads in the kernel realm.
     * @returns The completions, or null to fall back to default completion.
     */
    async complete(name: string, data: CompletionRequest, cwd = "/"): Promise<string[] | null> {
        const found = await this.find_program(name, cwd);
        if (!found) {
            return null;
        }

        // the completion only ever gets the shell's proxy, as for main
        const shell = data.shell ? unwrap_shell(data.shell) : undefined;

        // rebuilt so only the expected fields are passed on
        const completion_data: CompletionData = {
            term: data.term,
            kernel: data.kernel,
            shell: shell ? as_remote(create_shell_rpc_proxy(shell)) : undefined,
            args: data.args,
            unsubbed_args: data.unsubbed_args,
            raw_parts: data.raw_parts,
            current_partial: data.current_partial,
            arg_index: data.arg_index,
        };

        if (found.code_path && found.metadata.space !== "kernel") {
            const source = await this.#fs.read_file(found.code_path) as string;
            return await this.#isothread_manager.complete(found, source, completion_data);
        }

        const program_code = await this.load_program(found, KERNEL_HOST);
        if (!program_code.completion) {
            return null;
        }

        return await collect_completions(await program_code.completion(completion_data));
    }

    // imported as a module so the code gets its own scope, with no access to anything in the kernel
    async #import_program_code(source: string, source_url: string): Promise<ProgramCode> {
        const exports = await import_module_source(source, source_url);

        const default_export = exports.default as {main?: unknown, completion?: unknown} | undefined;
        const main = exports.main ?? default_export?.main;

        if (typeof main !== "function") {
            throw new Error("program does not export a main function");
        }

        return {
            main: main as ProgramMain,
            completion: (exports.completion ?? default_export?.completion) as CompletionGenerator | undefined,
            kernel_funcs: exports.kernel_funcs as KernelFuncs | undefined,
            threads: exports.threads as ThreadFuncs | undefined
        };
    }

    /**
     * Loads a program's code in the given host. Builtins always come from the virtual program store.
     */
    async load_program(name_or_found: string | FoundProgram, host: ProgramCodeHost): Promise<ProgramCode> {
        let found: FoundProgram;
        if (typeof name_or_found === "string") {
            const search_result = await this.find_program(name_or_found);
            if (!search_result) {
                throw new Error(`Program not found: ${name_or_found}`);
            }
            found = search_result;
        } else {
            found = name_or_found;
        }

        const {code_path, metadata} = found;

        try {
            if (!code_path) {
                const builtin = this.#virtual_programs.get(metadata.name);
                if (!builtin) {
                    throw new Error("not in the virtual program store");
                }

                return builtin as ProgramCode;
            }

            switch (host.kind) {
                case "kernel": {
                    const code_str = await this.#fs.read_file(code_path) as string;
                    return await this.#import_program_code(code_str, code_path);
                }
                default: {
                    // adding a host kind without handling it here is a compile error
                    const unhandled: never = host.kind;
                    throw new Error(`Unsupported program code host: ${unhandled}`);
                }
            }
        } catch (e) {
            throw new Error(`Failed to load program code for ${metadata.name}: ${e}`);
        }
    }

    // TODO: cleaner spawn interface, shame theres no function overloading (but could make two more methods)

    /**
     * Spawn a new process.
     * @param cmd_or_parse Either a command string or a pre-parsed command line to execute.
     * @param spawning_process The process that is spawning this new process. This should only be null if you're the kernel, which you aren't!
     * @param explicit_args Ignored if cmd_or_parse is a {@link ParsedCommandLine}. Otherwise, the explicit arguments to pass to the command.
     * @param given_shell The shell that is spawning this process, if any.
     * @param start_privileged Whether the spawner vouches for the program, so it isn't asked about: a kernelspace program runs without the prompt to allow it, and a userspace program's kernel funcs run without asking. It never gives a userspace program the kernel.
     * @param term_override An optional {@link TTY} to use for this process instead of the default kernel terminal. This is useful for daemons running virtual terminals.
     * @returns A {@link SpawnResult} containing the process context and a promise for its completion. You are responsible for terminating the process on an error or after execution.
     */
    async spawn(spawning_process: ProcessContext | UserspaceProcessContext | null, cmd_or_parse: string | ParsedCommandLine, explicit_args?: string[], given_shell?: AbstractShell | ParentShell, start_privileged?: boolean, term_override?: TTY): Promise<SpawnResult> {
        // a userspace program passes on the proxy of its shell, so resolve it back to the real one
        const shell = given_shell ? unwrap_shell(given_shell) : undefined;

        // TODO: is passing shell around annoying? how can it be alleviated without affecting separation of concerns?
        // TODO: replace the above with process ownership :)
        // TODO: now collecting spawning process for the cwd inheritance stuff so can now trivially add ownership

        // we may not be provided a parsed line (if this is a direct call, not from execute()), but we can create one by assumption
        // args are only used if cmd_or_parse is a string
        // by ensuring only 1 source of truth is used at a time, we avoid manipulation from conflicting data
        let parsed_line: ParsedCommandLine;
        if (typeof cmd_or_parse === "string") {
            if (!explicit_args) {
                explicit_args = [];
            }

            parsed_line = {
                command: cmd_or_parse,
                args: [...explicit_args],
                unsubbed_args: [...explicit_args],
                raw_parts: [cmd_or_parse, ...explicit_args],
                run_in_bg: false
            };
        } else {
            parsed_line = cmd_or_parse;
        }

        const {command} = parsed_line;

        // shallow clone args to avoid mutation exploits (you never know)
        const args = parsed_line.args.slice();

        // search for the command
        const program_search = await this.find_program(command, spawning_process ? spawning_process.cwd : "/");
        if (!program_search) {
            throw new Error(`Command not found: ${command}`);
        }

        const program_metadata = program_search.metadata;

        // validate that the name stored in the program matches the command called (a program run by path is called by its path instead)
        // under normal circumstances this should always be true, but doing this prevents obscure spoofing exploits
        if (!command.includes("/") && program_metadata.name !== command) {
            throw new Error(`Program name mismatch for command ${command}: expected ${command}, got ${program_metadata.name}`);
        }

        let compat = "1.0.0";
        if (typeof program_metadata.compat === "string") {
            compat = program_metadata.compat;
        }

        if (!semver_validate(compat)) {
            throw new Error(`Program ${program_metadata.name} has an invalid compat SemVer: ${compat}`);
        }

        if (semver_compare(compat, CURRENT_API_COMPAT) < 0) {
            throw new Error(`Program ${program_metadata.name} is not compatible with OllieOS ${CURRENT_API_COMPAT}. (Add compat: "${CURRENT_API_COMPAT}" to the program object to mark it as ported.)`);
        }

        const missing = this.#get_missing_requirements(program_metadata);
        if (missing.length > 0) {
            throw new Error(`The platform does not support the capabilities required by this program: ${missing.join(", ")}`);
        }

        // select the terminal to assign to the process
        const term = term_override || this.#term;

        // create new process context, inheriting cwd from spawning process (or root if spawned by kernel)
        const process = this.#process_manager.create_process(term, parsed_line, program_search.code_path ?? `/bin/${program_metadata.name}.js`, shell, spawning_process ? spawning_process.cwd : "/");

        // only kernelspace programs ever get the real kernel. start_privileged means the spawner is trusted, so it skips prompts rather than elevating:
        // a kernelspace program skips the prompt to run, and a userspace program's kernel funcs run without asking
        const kernelspace = program_metadata.space === "kernel";

        if (kernelspace && !start_privileged) {
            // not started by a trusted spawner, but the program wants to run in kernel space, so ask
            const maybe_kernel = await this.request_privilege(`Program ${program_search.display_name} requires privileged access to run: ${program_metadata.reason || "No reason provided."}`, process, "kernel");
            if (!maybe_kernel) {
                // abort spawn if the user denies the request
                process.kill(1);
                throw new Error(`Program ${program_metadata.name} requires privileged access to run, but the request was denied.`);
            }
        }

        const kernel_funcs_granted = !kernelspace && start_privileged === true;

        // reaching services on this device is its own permission, as it gives the program nothing else. kernelspace programs run on the page, which already has it
        let loopback_granted = false;
        if (!kernelspace && "needs_loopback" in program_metadata && program_metadata.needs_loopback === true) {
            loopback_granted = start_privileged === true || await this.request_privilege(`${program_search.display_name} wants to connect to services on this device (e.g. a local development server).`, process, "loopback");
            if (!loopback_granted) {
                process.kill(1);
                throw new Error(`Program ${program_metadata.name} needs to connect to services on this device, but the request was denied.`);
            }
        }

        // protect from pollution
        const data = Object.create(null) as ProgramMainData<UserspaceKernel | Kernel>;

        // provide either privileged or userspace kernel access
        if (kernelspace) {
            data.kernel = this;
            data.process = process;
        } else {
            data.kernel = as_remote(this.create_userspace_proxy(process));
            data.process = as_remote(process.create_userspace_proxy());
        }

        data.term = kernelspace ? term : as_remote(term.create_userspace_proxy());
        data.args = args;
        data.shell = kernelspace || !shell ? shell : as_remote(create_shell_rpc_proxy(shell));
        data.unsubbed_args = parsed_line.unsubbed_args;
        data.raw_parts = parsed_line.raw_parts;
        data.sdk = kernelspace ? sdk : undefined;

        Object.freeze(data);

        let result_promise: Promise<number>;

        const itm = this.#isothread_manager;
        if (kernelspace || !program_search.code_path) {
            // running in kernel space, so don't use an isothread
            // TODO: the last condition allows virtual programs to run in kernel space. this is because there is no code to treat as a string yet (not yet written to fs)

            // load program code from fs, or from the virtual store for builtins
            // the source of a program on the fs is kept, so its thread functions can still run in isothreads
            let program_code: ProgramCode;
            let source: string | null = null;
            try {
                if (program_search.code_path) {
                    source = await this.#fs.read_file(program_search.code_path) as string;
                    program_code = await this.#import_program_code(source, program_search.code_path);
                } else {
                    program_code = await this.load_program(program_search, KERNEL_HOST);
                }
            } catch (e) {
                // don't leave a process behind for a program that never started
                process.kill(1);
                throw e;
            }

            this.#spawned_code.set(process.pid, {found: program_search, code: Promise.resolve(program_code), source, kernel_funcs_granted, loopback_granted});

            // create a promise that resolves when the program completes
            result_promise = Promise.resolve(program_code.main(data as ProgramMainData));
        } else {
            // use an isothread to protect the kernel for this userspace process

            let source: string;
            try {
                source = await this.#fs.read_file(program_search.code_path) as string;
            } catch (e) {
                // don't leave a process behind for a program that never started
                process.kill(1);
                throw e;
            }

            this.#spawned_code.set(process.pid, {found: program_search, source, code: null, kernel_funcs_granted, loopback_granted});

            try {
                result_promise = itm.run(program_search, source, process, data as ProgramMainData, loopback_granted).completion;
            } catch (e) {
                // don't leave a process behind for a program that never started (e.g. needs_dom with no window manager)
                process.kill(1);
                throw e;
            }

        }

        // killing the process (ctrl+c, kill, power off) has to take its threads down with it
        process.add_teardown(() => itm.terminate(process.pid));

        // killing the process ends it as far as callers are concerned, even if in-realm code is still running
        const killed = new Promise<number>((resolve) => process.add_exit_listener(resolve));
        result_promise = Promise.race([result_promise, killed]);

        process.add_teardown(() => this.#spawned_code.delete(process.pid));

        // TODO: expose function equivalent to process.kill(await result_promise) as a shorthand for programs calling others

        return {
            process,
            completion: result_promise
        };
    }

    /**
     * Throw all the toys out of the pram.
     * @param message The panic message to show at the top of the panic screen.
     * @param debug_info Optional debug information to show below the panic message. It is usually helpful to pass the error message and stack trace here.
     */
    panic(message: string, debug_info?: string) {
        if (this.#panicked) {
            return;
        }

        this.#panicked = true;

        // print formatted panic to js console
        console.error(`%cPANIC: ${message}\n${debug_info || ""}`, "background: red; color: white; font-weight: bold;");

        const proc_mgr = this.get_process_manager();
        const pids = proc_mgr.list_pids();

        let process_info = ""

        for (const pid of pids) {
            const proc = proc_mgr.get_process(pid);

            if (proc) {
                process_info += `- PID ${proc.pid}: ${proc.source_command.command} (started at ${proc.created_at.toISOString()})\n`;
            }
        }

        // remove last newline
        process_info = process_info.trimEnd();

        // collect all terminals in use
        const terminals = new Set<TTY>();
        terminals.add(this.#term);

        for (const pid of pids) {
            const proc = proc_mgr.get_process(pid)!;
            terminals.add(proc.terminal);
        }

        // tell all terminals to panic
        for (const term of terminals) {
            term.handle_kernel_panic(message, process_info, debug_info);
        }

        this.#isothread_manager.terminate_all();
        proc_mgr.dispose_all();

        this.#mark_ended({
            kind: "panic",
            message,
            debug_info
        });
    }

    /**
     * Boot the kernel by starting the init system. Also calls {@link Kernel.dispose} on ending to clear any side effects of the kernel running.
     * @param on_init_spawned Optional callback that is called once the init program has been spawned.
     * @returns A promise that resolves at the end of all OllieOS execution (i.e. when init exits), the end reason.
     */
    async boot(on_init_spawned?: (kernel: Kernel) => Promise<void>): Promise<EndReason> {
        try {
            if (!this.has_isothread_manager()) {
                console.warn("Security warning: No isothread manager present, so userspace programs will run in kernel space.");
            }

            const fs = this.get_fs();

            await this.#move_legacy_package_folders();

            // read /boot/init to determine init system
            let init_program: string;
            let init_args: string[] = [];

            try {
                const init_data = await fs.read_file("/boot/init") as string;
                init_program = init_data.trim();
            } catch {
                this.panic("Failed to read /boot/init to determine init system!");
                return {
                    kind: "panic",
                    message: "Failed to read /boot/init to determine init system!"
                };
            }

            if (!init_program) {
                this.panic("No init program specified in /boot/init!");
                return {
                    kind: "panic",
                    message: "No init program specified in /boot/init!"
                };
            }

            // separate args if any
            const init_parts = init_program.split(" ");
            init_program = init_parts[0];

            if (init_parts.length > 1) {
                init_args = init_parts.slice(1);
            }

            // run init program
            try {
                const init = await this.spawn(null, init_program, init_args, undefined, true);

                this.#init_program_name = init_program;
                this.#term.focus();

                if (on_init_spawned) {
                    on_init_spawned(this).catch((e) => {
                        console.error(e);
                    });
                }

                if (init.process.pid !== 1) {
                    this.panic(`init program ${init_program} did not start as PID 1!`);
                    return await this.#ended;
                }

                try {
                    const init_exit = init.completion.then((exit_code): EndReason | Promise<EndReason> => {
                        if (!this.#powering_off) {
                            this.panic(`init program ${init_program} exited ${exit_code === 0 ? "unexpectedly" : "with an error"}!`, `Exit code: ${exit_code}`);
                        }

                        return this.#ended;
                    });

                    return await Promise.race([init_exit, this.#ended]);
                } catch (e) {
                    console.error(e);
                    this.panic(`init program ${init_program} error!`, e.toString() + "\n" + e.stack);
                    return await this.#ended;
                }
            } catch (e) {
                console.error(e);
                this.panic(`Failed to start init program ${init_program}!`, e.toString() + "\n" + e.stack);
                return await this.#ended;
            }
        } finally {
            this.dispose();
        }
    }

    #privilege_request_queue: EnqueuedPrivilegeRequest[] = [];
    #is_privilege_queue_handling = false;

    // packages used to live in /usr/bin/<package>/, now programs are flat in /usr/bin and the rest is in /usr/lib/<package>/
    // can't spawn anything before init, so move the old folders aside and let 'pkg migrate' reinstall them
    async #move_legacy_package_folders() {
        const fs = this.get_fs();

        if (!(await fs.dir_exists("/usr/bin")) || await fs.exists(MIGRATION_PATH)) {
            return;
        }

        const legacy_packages: string[] = [];
        for (const entry of await fs.list_dir("/usr/bin")) {
            if (await fs.dir_exists(fs.join("/usr/bin", entry))) {
                legacy_packages.push(entry);
            }
        }

        if (legacy_packages.length === 0) {
            return;
        }

        const backup_dir = `${LEGACY_PACKAGE_BACKUP_ROOT}/${Date.now()}`;
        await fs.make_dir(backup_dir);

        for (const pkg of legacy_packages) {
            await fs.move_dir(fs.join("/usr/bin", pkg), fs.join(backup_dir, pkg));
        }

        const state: MigrationState = {backup_dir, packages: legacy_packages, graph_reset: false};
        await fs.write_file(MIGRATION_PATH, JSON.stringify(state));

        this.#term.writeln(`Packages need to be reinstalled after an update. Run 'pkg migrate' to reinstall them (old files are kept in ${backup_dir}).\n`);
    }

    async #handle_privilege_request({reason, kind, process, resolve}: EnqueuedPrivilegeRequest) {
        // read /sys/privilege_agent to determine privilege agent
        const fs = this.get_fs();
        let agent_program = "default_privilege_agent";
        try {
            const agent_data = await fs.read_file("/sys/privilege_agent") as string;
            agent_program = agent_data.trim();
        } catch {
            // ignore, use default
            console.warn("Failed to read /sys/privilege_agent, using default privilege agent.");
        }

        if (!agent_program) {
            agent_program = "default_privilege_agent";
            console.warn("/sys/privilege_agent is empty, using default privilege agent.");
        }

        // create an unassigned ipc channel
        const ipc = this.get_ipc();
        const channel_id = ipc.reserve_kernel_channel();

        // the prompt goes to the requesting process's terminal, so make sure keys typed in answer reach it rather than a window that had focus
        process.terminal.focus();

        // spawn the privilege agent program, passing the channel id, and assign the channel to it
        // make sure it is displayed on the requesting process' terminal
        // vital that it passes the terminal, not the full shell, as a userspace program can manipulate the shell to pass a malicious terminal that autoaccepts
        const agent_proc = await this.spawn(process, agent_program, [channel_id.toString()], undefined, false, process.terminal);
        ipc.assign_kernel_channel(channel_id, agent_proc.process.pid);

        let handling_request = false;
        let approved: boolean | null = null;

        // listen for response on the channel
        ipc.channel_listen(channel_id, KERNEL_FAKE_PID, async (msg) => {
            const data = msg.data as { process: UserspaceOtherProcessContext; granted?: boolean; handling?: boolean; };

            // validate approved pid matches requesting pid
            if (data.process.pid !== process.pid) {
                console.warn(`Privilege request response pid ${data.process.pid} does not match requesting pid ${process.pid}, ignoring response.`);
                return;
            }

            // check if handling acknowledgement
            if (data.handling) {
                handling_request = true;
                return;
            }

            // otherwise, check for granted/denied
            if (data.granted !== undefined) {
                approved = data.granted;
            }
        });

        const process_proxy = process.create_userspace_proxy_as_other_process();

        // wait to handle for up to 10 seconds, repeating the request if not yet being handled
        // overall timeout up to 60 seconds
        const start_time = Date.now();
        // TODO: cleaner logic here
        while ((Date.now() - start_time) < 60000 && approved === null && (handling_request || (Date.now() - start_time) < 10000)) {
            if (!handling_request) {
                const request: PrivilegeAgentRequest = {
                    process: process_proxy,
                    reason,
                    kind,
                };

                ipc.channel_send(channel_id, KERNEL_FAKE_PID, request);
            }

            await new Promise((resolve_timeout) => setTimeout(resolve_timeout, 500));
        }

        ipc.destroy_channel(channel_id);

        if (approved === null) {
            console.warn("Privilege request timed out.");
        }

        agent_proc.process.kill(approved === null ? 1 : 0);

        // return result
        resolve(approved === true);
    }

    #handle_privilege_request_queue() {
        if (this.#is_privilege_queue_handling) {
            return;
        }

        console.log("Handling privilege request queue...");
        this.#is_privilege_queue_handling = true;

        const handle_next = () => {
            const next_request = this.#privilege_request_queue.shift();
            if (next_request) {
                this.#handle_privilege_request(next_request).then(() => {
                    handle_next();
                });
            } else {
                this.#is_privilege_queue_handling = false;
                console.log("Finished handling privilege request queue.");
            }
        };

        handle_next();
    }

    /**
     * Request privileged access from the kernel.
     * @param reason The reason for requesting privileged access.
     * @param process The process requesting privileged access.
     * @param kind What is being asked for, so the privilege agent can describe it.
     * @returns A boolean indicating whether privileged access should be granted.
     */
    async request_privilege(reason: string, process: ProcessContext, kind: PrivilegeRequestKind = "kernel"): Promise<boolean> {
        // TODO: a way to skip this when already privileged? or by pid?
        // TODO: remember my answer option when /sys security is implemented
        // TODO: implement killing in the proxies so that when the process dies, any privileged access is revoked
        // TODO: fallback logic if process undefined (because a privileged process called this func without expecting to so had wrong types)

        if (!reason) {
            reason = "No reason provided";
        }

        // enqueue the request to ensure it is handled sequentially
        console.log(`Enqueuing privilege request for reason: ${reason}`);
        return new Promise((resolve) => {
            this.#privilege_request_queue.push({reason, kind, process, resolve});

            // begin handling the queue if not already doing so
            this.#handle_privilege_request_queue();
        });
    }

    /**
     * Runs one of the calling process's own kernel functions in kernel space, after prompting. Typed per program via {@link UserspaceKernel.request_kernel_func}.
     */
    async request_kernel_func(process: ProcessContext, name: string, reason: string, input?: unknown): Promise<unknown> {
        const spawned = this.#spawned_code.get(process.pid);
        if (!spawned) {
            throw new Error(`Process ${process.pid} has no spawned code to request kernel functions from.`);
        }

        if (typeof name !== "string") {
            throw new KernelFuncNotFoundError(String(name));
        }

        // code already loaded in kernel space can be checked before bothering the user
        if (spawned.code) {
            const loaded_code = await spawned.code;
            if (!loaded_code.kernel_funcs || !Object.hasOwn(loaded_code.kernel_funcs, name)) {
                throw new KernelFuncNotFoundError(name);
            }
        }

        const granted = spawned.kernel_funcs_granted || await this.request_privilege(`${spawned.found.display_name} wants to run its kernel function "${name}": ${reason}`, process, "kernel_func");
        if (!granted) {
            throw new NotAllowedError("rejected by user");
        }

        if (!spawned.code) {
            if (spawned.source === null) {
                throw new Error(`Process ${process.pid} has no code or source to request kernel functions from.`);
            }

            // imported from the source the process was spawned with (not re-read from disk, which may have changed since), and only once granted
            // the promise is stored so requests arriving together share one import
            spawned.code = this.#import_program_code(spawned.source, spawned.found.code_path ?? spawned.found.metadata.name);
        }

        const program_code = await spawned.code;

        if (!program_code.kernel_funcs || !Object.hasOwn(program_code.kernel_funcs, name)) {
            throw new KernelFuncNotFoundError(name);
        }

        const data: KernelFuncData = {
            kernel: this,
            process,
            sdk,
            term: process.terminal,
            shell: process.shell,
        };

        return await program_code.kernel_funcs[name](data, input);
    }

    /**
     * Runs one of the calling process's own thread functions, in an isothread when possible. Typed per program via {@link UserspaceProcessContext.run_thread}.
     */
    async run_thread(process: ProcessContext, name: string, input?: unknown): Promise<unknown> {
        const spawned = this.#spawned_code.get(process.pid);
        if (!spawned) {
            throw new Error(`Process ${process.pid} has no spawned code to run threads from.`);
        }

        if (typeof name !== "string") {
            throw new ThreadNotFoundError(String(name));
        }

        // a thread only ever gets userspace access, whatever space its program runs in
        const data: ThreadData = {
            kernel: as_remote(this.create_userspace_proxy(process)),
            process: as_remote(process.create_userspace_proxy()),
            term: as_remote(process.terminal.create_userspace_proxy()),
        };

        if (spawned.source !== null) {
            return await this.#isothread_manager.run_thread(spawned.found, spawned.source, process.pid, name, input, data, spawned.loopback_granted);
        }

        // no source to send to an isothread (e.g. a builtin), so the function runs where the program itself does
        const program_code = spawned.code ? await spawned.code : null;
        if (!program_code?.threads || !Object.hasOwn(program_code.threads, name)) {
            throw new ThreadNotFoundError(name);
        }

        return await program_code.threads[name](data, input);
    }

    power_off(): Promise<void> {
        if (!this.#powering_off && !this.#panicked) {
            this.#powering_off = true;
            this.#power_off_all();
        }

        // resolves once the run has ended, whether this power off finished or something else (e.g. a panic) ended it first
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        return this.#ended.then(() => {});
    }

    async #power_off_all(): Promise<void> {
        const proc_mgr = this.get_process_manager();

        // newest first, so init goes last
        const processes = proc_mgr.list_pids().reverse()
            .map((pid) => proc_mgr.get_process(pid))
            .filter((proc) => proc !== undefined);

        for (const proc of processes) {
            proc.kill();
        }

        // wait for all processes to terminate
        await proc_mgr.wait_for_terminations();

        // only now do the terminals go, so nothing still running can write to a closed one
        for (const proc of processes) {
            proc.terminal.dispose();
        }

        this.#term.dispose();

        proc_mgr.dispose_all();

        this.#mark_ended({
            kind: "power_off",
            reboot: this.#is_reboot
        });
    }

    /**
     * Releases everything the kernel created itself (e.g. its process manager's background cleanup, and its fallback isothread manager), so another kernel can run in its place (e.g. on reboot) without anything piling up.
     * Call it once boot() has returned. What was passed to the constructor (terminal, filesystem, managers) belongs to the caller, to dispose or reuse for the next kernel.
     */
    dispose(): void {
        if (this.#disposed) {
            return;
        }

        this.#disposed = true;

        // guests normally go with the processes that own them, this catches any left over
        this.#hypervisor.dispose();

        this.#process_manager.dispose();

        // only the fallback was made here, a real one was passed in
        if (!this.#isothread_manager_is_real) {
            this.#isothread_manager.dispose();
        }
    }

    async reboot() {
        this.#is_reboot = true;
        await this.power_off();
    }

    get_memory_usage(): {used: number | null, limit: number | null} {
        if (typeof performance === "undefined" || !("memory" in performance)) {
            return {
                used: null,
                limit: null,
            };
        }

        const { usedJSHeapSize, jsHeapSizeLimit } = (performance as any).memory;
        return {
            used: usedJSHeapSize,
            limit: jsHeapSizeLimit,
        };
    }

    constructor(opts: {
        term: TTY,
        fs: AbstractFileSystem,
        wm?: AbstractWindowManager,
        net_manager?: AbstractNetworkManager,
        platform?: AbstractPlatformAPI,
        virtual_programs?: Map<string, VirtualProgram>,
        guest_systems?: Record<string, GuestSystem>,
        isothread_manager?: AbstractIsoThreadManager
    }) {
        this.#term = opts.term;
        this.#fs = opts.fs;
        this.#wm = opts.wm || null;
        this.#net_manager = opts.net_manager || null;
        this.#process_manager = new ProcessManager(this.#wm, this.#net_manager);
        this.#process_manager.set_thread_runner((process, name, input) => this.run_thread(process, name, input));
        this.#platform = opts.platform || null;
        this.#virtual_programs = opts.virtual_programs || new Map();

        if (opts.isothread_manager) {
            this.#isothread_manager = opts.isothread_manager;
            this.#isothread_manager_is_real = true;
        }

        // guests inherit virtual programs, as where builtins have no code in /bin (e.g. node and ios) there is none to copy to their disks
        this.#hypervisor = new Hypervisor(this, (guest_opts) => new Kernel({virtual_programs: this.#virtual_programs, ...guest_opts}), opts.guest_systems);
    }

    /**
     * Create a userspace proxy of this kernel for use in a userspace process.
     * @param process The process to create the proxy for.
     * @returns A {@link UserspaceKernel} proxy of this kernel.
     */
    create_userspace_proxy(process: ProcessContext): UserspaceKernel {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const self = this;
        const proxy = Object.create(null);

        const kernel_fs = self.get_fs();

        const proc_mgr_proxy = self.get_process_manager().create_userspace_proxy(process.pid);
        const fs_proxy = AbstractFileSystem.create_userspace_proxy(kernel_fs, process, () => self.get_private_storage_path(process));

        // managers are fixed at construction, so each proxy is built once and the same one is always returned
        const wm = self.get_window_manager();
        const wm_proxy = wm ? wm.create_userspace_proxy() : null;
        const net_mgr = self.get_network_manager();
        const net_mgr_proxy = net_mgr ? net_mgr.create_userspace_proxy() : null;
        const platform = self.get_platform();
        const platform_proxy = platform ? platform.create_userspace_proxy((reason) => self.request_privilege(reason, process, "confirm")) : null;

        Object.defineProperties(proxy, {
            privileged: { value: false, enumerable: true },
            get_fs: { value: () => fs_proxy, enumerable: true },
            get_window_manager: { value: () => wm_proxy, enumerable: true },
            has_window_manager: { value: () => self.has_window_manager(), enumerable: true },
            get_network_manager: { value: () => net_mgr_proxy, enumerable: true },
            has_network_manager: { value: () => self.has_network_manager(), enumerable: true },
            get_platform: { value: () => platform_proxy, enumerable: true },
            has_platform: { value: () => self.has_platform(), enumerable: true },
            get_process_manager: { value: () => proc_mgr_proxy, enumerable: true },
            get_ipc: { value: () => proc_mgr_proxy.ipc_manager, enumerable: true },
            has_isothread_manager: { value: () => self.has_isothread_manager(), enumerable: true },
            get_isothread_manager_unique_type_name: { value: () => self.get_isothread_manager()?.get_unique_type_name(), enumerable: true },
            get_env_info: { value: () => self.get_env_info(), enumerable: true },
            spawn: {
                // force the process to pass its own terminal as the one to use
                value: async (command: string | ParsedCommandLine, args?: string[], shell?: AbstractShell | ParentShell) =>
                    create_spawn_result_proxy(await self.spawn(process, command, args, shell, false, process.terminal)),
                enumerable: true
            },

            request_kernel_func: {
                value: (name: string, reason: string, input?: unknown) => self.request_kernel_func(process, name, reason, input),
                enumerable: true
            },

            create_guest: {
                value: async (spec: GuestSpec) => (await self.#hypervisor.create(process, spec)).create_userspace_proxy(),
                enumerable: true
            },
            list_disks: { value: () => self.#hypervisor.list_disks(process), enumerable: true },
            delete_disk: { value: (name: string) => self.#hypervisor.delete_disk(process, name), enumerable: true },

            find_program: { value: (name: string) => self.find_program(name, process.cwd), enumerable: true },
            list_programs: { value: () => self.list_programs(), enumerable: true },

            // loading program code was never exposed directly: it would import (and run) other programs' code in the kernel realm, escaping isolation
            complete: {
                value: (name: string, data: CompletionRequest) => {
                    if (typeof name !== "string") {
                        throw new Error("complete only accepts a string name in userspace");
                    }

                    return self.complete(name, data, process.cwd);
                },
                enumerable: true
            },

            get_memory_usage: {
                value: () => self.get_memory_usage(),
                enumerable: true
            }
        });

        return finalise_userspace_proxy(proxy, USERSPACE_KERNEL_ANNOTATIONS);
    }
}

// TODO: document the other kernel classes etc. could use {@inheritDoc} to make it easier for filesystem as will not be overridden by userspace much
