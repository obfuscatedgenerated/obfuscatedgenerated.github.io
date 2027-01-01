import { AbstractFileSystem, type UserspaceFileSystem } from "./filesystem";
import { AbstractWindowManager, UserspaceWindowManager } from "./windowing";
import { AbstractNetworkManager, UserspaceNetworkManager } from "./network";
import { AbstractPlatformAPI, UserspacePlatformAPI } from "./platform";
import { IPCManager, ProcessContext, ProcessManager, UserspaceIPCManager, UserspaceOtherProcessContext, UserspaceProcessContext, UserspaceProcessManager, UserspaceSpawnedProcessContext } from "./processes";
import { AbstractShell, ParentShell } from "./abstract_shell";
import { CompletionRequest, CompletionGenerator, KernelFuncs, Program, ProgramMain, ProgramMetadata, RequestKernelFunc, ThreadFuncs } from "./types";
import { type TTY } from "./term_ctl";
import { type remote_as_declared, type sync_members } from "./rpc";
import { AbstractIsoThreadManager } from "./isothreads";
import { type DiskInfo, type GuestSpec, type GuestSystem, Hypervisor, type UserspaceGuest } from "./hypervisor";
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
export declare const USERSPACE_SPAWN_RESULT_ANNOTATIONS: {
    readonly process: "eager_handle";
};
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
/**
 * How the RPC layer accesses the kernel's userspace proxy: these members read synchronously, everything else goes to the kernel.
 * @hidden
 */
export declare const USERSPACE_KERNEL_ANNOTATIONS: {
    readonly privileged: "constant";
    readonly get_fs: "eager_handle";
    readonly get_window_manager: "eager_handle";
    readonly has_window_manager: "constant";
    readonly get_network_manager: "eager_handle";
    readonly has_network_manager: "constant";
    readonly get_platform: "eager_handle";
    readonly has_platform: "constant";
    readonly get_process_manager: "eager_handle";
    readonly get_ipc: "eager_handle";
    readonly has_isothread_manager: "constant";
    readonly get_isothread_manager_unique_type_name: "constant";
    readonly get_env_info: "constant";
};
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
    get_env_info(): {
        version: string;
        env: string;
    };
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
    find_program(name: string): Promise<{
        code_path?: string;
        metadata: ProgramMetadata;
    } | null>;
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
    get_memory_usage(): {
        used: number | null;
        limit: number | null;
    };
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
export interface FoundProgram {
    code_path: string | null;
    metadata: ProgramMetadata;
    display_name: string;
}
export interface ProgramCode {
    main: ProgramMain;
    completion?: CompletionGenerator;
    kernel_funcs?: KernelFuncs;
    threads?: ThreadFuncs;
}
export type VirtualProgram = Program & Pick<ProgramCode, "kernel_funcs" | "threads">;
/**
 * Where program code is evaluated. Only kernelspace exists until isothreads are implemented; an isothread host will be added as another kind.
 */
export type ProgramCodeHost = {
    readonly kind: "kernel";
};
export declare const KERNEL_HOST: ProgramCodeHost;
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
export declare const HEADER_REGEX: RegExp;
export declare const parse_header: (code: string) => ProgramMetadata | null;
export declare const read_program_json_metadata: (fs: AbstractFileSystem, code_path: string) => Promise<ProgramMetadata | null>;
export declare const get_program_metadata: (fs: AbstractFileSystem, code_path: string) => Promise<ProgramMetadata | null>;
/**
 * Interface for interacting with the kernel.
 *
 * For the userspace API, see {@link UserspaceKernel}.
 *
 * @group Kernel (Privileged)
 * @category Kernel
 */
export declare class Kernel {
    #private;
    /**
     * Whether this kernel interface has privileged access (always true for Kernel class).
     */
    get privileged(): boolean;
    /**
     * Whether the kernel has panicked.
     */
    get panicked(): boolean;
    /**
     * Access the chosen {@link AbstractFileSystem} implementation for this kernel.
     */
    get_fs(): AbstractFileSystem;
    /**
     * Access the chosen {@link AbstractWindowManager} implementation for this kernel, if any.
     */
    get_window_manager(): AbstractWindowManager | null;
    /**
     * Determine if a window manager is present.
     */
    has_window_manager(): boolean;
    /**
     * Access the chosen {@link AbstractNetworkManager} implementation for this kernel, if any.
     */
    get_network_manager(): AbstractNetworkManager | null;
    /**
     * Determine if a network manager is present.
     */
    has_network_manager(): boolean;
    /**
     * Access the chosen {@link AbstractPlatformAPI} implementation for this kernel, if any.
     */
    get_platform(): AbstractPlatformAPI | null;
    /**
     * Determine if a platform API is present.
     */
    has_platform(): boolean;
    /**
     * Access the {@link ProcessManager} for this kernel.
     */
    get_process_manager(): ProcessManager;
    /**
     * Access the {@link IPCManager} for this kernel.
     */
    get_ipc(): IPCManager;
    /**
     * Who a process's program is, as far as the kernel can vouch: the path it was loaded from, relative to the root and without .js (e.g. "usr/bin/vm"), for programs in a directory userspace can't write (/bin and /usr/bin).
     * Null for anything else (e.g. a program run from the user's files), as anything able to rewrite it could pose as it. The program never says who it is itself, so this can't be claimed.
     */
    get_program_identity(process: ProcessContext): string | null;
    /**
     * The directory of a process's private storage, named after its program's identity (e.g. /var/lib/private/usr/bin/vm). Null for a program the kernel can't vouch for (see {@link Kernel.get_program_identity}).
     */
    get_private_storage_path(process: ProcessContext): string | null;
    /**
     * Access the {@link Hypervisor}, which runs guest kernels for processes.
     */
    get_hypervisor(): Hypervisor;
    get_isothread_manager(): AbstractIsoThreadManager | null;
    has_isothread_manager(): boolean;
    /**
     * Access the version and environment info assigned to this kernel.
     */
    get_env_info(): {
        version: string;
        env: string;
    };
    /**
     * Assign version and environment info to this kernel.
     * @param version The version of OllieOS running.
     * @param env Custom string representing the environment OllieOS is running in (i.e. "web", "node", etc).
     */
    set_env_info(version: string, env: string): void;
    /**
     * Finds a program by name in the program directories, or by path if the name contains a "/". As on Linux, the working directory is never searched for a bare name, so a file there can't stand in for a real program.
     * @param cwd The directory a relative path is resolved from.
     */
    find_program(name: string, cwd?: string): Promise<FoundProgram | null>;
    list_programs(): Promise<ListedProgram[]>;
    /**
     * Runs a program's tab completion. Programs that would be isothreaded when spawned also complete in an isothread, so their code never loads in the kernel realm.
     * @returns The completions, or null to fall back to default completion.
     */
    complete(name: string, data: CompletionRequest, cwd?: string): Promise<string[] | null>;
    /**
     * Loads a program's code in the given host. Builtins always come from the virtual program store.
     */
    load_program(name_or_found: string | FoundProgram, host: ProgramCodeHost): Promise<ProgramCode>;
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
    spawn(spawning_process: ProcessContext | UserspaceProcessContext | null, cmd_or_parse: string | ParsedCommandLine, explicit_args?: string[], given_shell?: AbstractShell | ParentShell, start_privileged?: boolean, term_override?: TTY): Promise<SpawnResult>;
    /**
     * Throw all the toys out of the pram.
     * @param message The panic message to show at the top of the panic screen.
     * @param debug_info Optional debug information to show below the panic message. It is usually helpful to pass the error message and stack trace here.
     */
    panic(message: string, debug_info?: string): void;
    /**
     * Boot the kernel by starting the init system. Also calls {@link Kernel.dispose} on ending to clear any side effects of the kernel running.
     * @param on_init_spawned Optional callback that is called once the init program has been spawned.
     * @returns A promise that resolves at the end of all OllieOS execution (i.e. when init exits), the end reason.
     */
    boot(on_init_spawned?: (kernel: Kernel) => Promise<void>): Promise<EndReason>;
    /**
     * Request privileged access from the kernel.
     * @param reason The reason for requesting privileged access.
     * @param process The process requesting privileged access.
     * @param kind What is being asked for, so the privilege agent can describe it.
     * @returns A boolean indicating whether privileged access should be granted.
     */
    request_privilege(reason: string, process: ProcessContext, kind?: PrivilegeRequestKind): Promise<boolean>;
    /**
     * Runs one of the calling process's own kernel functions in kernel space, after prompting. Typed per program via {@link UserspaceKernel.request_kernel_func}.
     */
    request_kernel_func(process: ProcessContext, name: string, reason: string, input?: unknown): Promise<unknown>;
    /**
     * Runs one of the calling process's own thread functions, in an isothread when possible. Typed per program via {@link UserspaceProcessContext.run_thread}.
     */
    run_thread(process: ProcessContext, name: string, input?: unknown): Promise<unknown>;
    power_off(): Promise<void>;
    /**
     * Releases everything the kernel created itself (e.g. its process manager's background cleanup, and its fallback isothread manager), so another kernel can run in its place (e.g. on reboot) without anything piling up.
     * Call it once boot() has returned. What was passed to the constructor (terminal, filesystem, managers) belongs to the caller, to dispose or reuse for the next kernel.
     */
    dispose(): void;
    reboot(): Promise<void>;
    get_memory_usage(): {
        used: number | null;
        limit: number | null;
    };
    constructor(opts: {
        term: TTY;
        fs: AbstractFileSystem;
        wm?: AbstractWindowManager;
        net_manager?: AbstractNetworkManager;
        platform?: AbstractPlatformAPI;
        virtual_programs?: Map<string, VirtualProgram>;
        guest_systems?: Record<string, GuestSystem>;
        isothread_manager?: AbstractIsoThreadManager;
    });
    /**
     * Create a userspace proxy of this kernel for use in a userspace process.
     * @param process The process to create the proxy for.
     * @returns A {@link UserspaceKernel} proxy of this kernel.
     */
    create_userspace_proxy(process: ProcessContext): UserspaceKernel;
}
