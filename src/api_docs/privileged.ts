/**
 * @group Kernel (Privileged)
 * @groupDescription API documentation for the additional privileged full kernel access API (granted to programs with privileged access).
 *
 * @category Kernel
 */
export { Kernel, type SpawnResult } from "../kernel";

/**
 * @group Kernel (Privileged)
 * @category Filesystem
 */
export { AbstractFileSystem } from "../kernel/filesystem";
export { ScopedFileSystem, type ScopedFileSystemOptions, type ScopedFileSystemTarget } from "../fs_impl/scoped";

/**
 * @group Kernel (Privileged)
 * @category Terminal
 */
export {AbstractTerminal, type KeyEvent, type KeyEventHandler, type RegisteredKeyEventIdentifier, type ReadLineKeyHandler} from "../kernel/term_ctl";

/**
 * @group Kernel (Privileged)
 * @category Processes
 */
export { ProcessManager, ProcessContext, IPCManager } from "../kernel/processes";

/**
 * @group Kernel (Privileged)
 * @category Windowing
 */
export { AbstractWindow, AbstractWindowManager, type WindowCompositionLayer, type PrivilegedCompositionLayer } from "../kernel/windowing";

/**
 * @group Kernel (Privileged)
 * @category Networking
 */
export { AbstractNetworkManager, AbstractServerSocket, AbstractClientSocket, type ServerSocketEvent, type ServerSocketEventListener, type ClientSocketEvent, type ClientSocketEventListener, type SocketConnectionListener } from "../kernel/network";

/**
 * @group Kernel (Privileged)
 * @category Platform
 */
export {AbstractPlatformAPI} from "../kernel/platform";


/**
 * @group Kernel (Privileged)
 * @category Platform
 */
export {type CapabilityImplementations} from "../kernel/platform_capabilities";


// TODO: figure out why groups/categories dont always descend properly (manually defined groups on kernel etc) or just define it everywhere on each interface

/**
 * @group Kernel (Privileged)
 * @category Hypervisor
 */
export {Hypervisor, Guest, type GuestDrivers} from "../kernel/hypervisor";
export {type EndReason, type EndReasonPower, type EndReasonPanic} from "../kernel";
export {BridgedTerminal, type BridgedTerminalOptions} from "../term_impl/bridged";
