/**
 * @group Kernel (Privileged)
 * @groupDescription API documentation for the additional privileged full kernel access API (granted to programs with privileged access).
 *
 * @category Kernel
 */
export { Kernel, type SpawnResult } from "@ollieos/kernel/index";

/**
 * @group Kernel (Privileged)
 * @category Filesystem
 */
export { AbstractFileSystem } from "@ollieos/kernel/filesystem";
export { ScopedFileSystem, type ScopedFileSystemOptions, type ScopedFileSystemTarget } from "@ollieos/kernel/hypervisor/scoped";

/**
 * @group Kernel (Privileged)
 * @category Terminal
 */
export {AbstractTerminal, type KeyEvent, type KeyEventHandler, type RegisteredKeyEventIdentifier, type ReadLineKeyHandler} from "@ollieos/kernel/term_ctl";

/**
 * @group Kernel (Privileged)
 * @category Processes
 */
export { ProcessManager, ProcessContext, IPCManager } from "@ollieos/kernel/processes";

/**
 * @group Kernel (Privileged)
 * @category Windowing
 */
export { AbstractWindow, AbstractWindowManager, type WindowCompositionLayer, type PrivilegedCompositionLayer } from "@ollieos/kernel/windowing";

/**
 * @group Kernel (Privileged)
 * @category Networking
 */
export { AbstractNetworkManager, AbstractServerSocket, AbstractClientSocket, type ServerSocketEvent, type ServerSocketEventListener, type ClientSocketEvent, type ClientSocketEventListener, type SocketConnectionListener } from "@ollieos/kernel/network";

/**
 * @group Kernel (Privileged)
 * @category Platform
 */
export {AbstractPlatformAPI} from "@ollieos/kernel/platform";


/**
 * @group Kernel (Privileged)
 * @category Platform
 */
export {type CapabilityImplementations} from "@ollieos/kernel/platform_capabilities";


// TODO: figure out why groups/categories dont always descend properly (manually defined groups on kernel etc) or just define it everywhere on each interface

/**
 * @group Kernel (Privileged)
 * @category Hypervisor
 */
export {Hypervisor, Guest, type GuestDrivers} from "@ollieos/kernel/hypervisor";
export {type EndReason, type EndReasonPower, type EndReasonPanic} from "@ollieos/kernel/index";
export {BridgedTerminal, type BridgedTerminalOptions} from "@ollieos/kernel/hypervisor/bridged";
