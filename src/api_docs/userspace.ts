/**
 * @group Userspace
 * @groupDescription API documentation for the userspace program API.
 *
 * @category Kernel
 */
export {type UserspaceKernel, type UserspaceSpawnResult, type ParsedCommandLine, type ListedProgram, type PrivilegeRequestKind, type PrivilegeAgentRequest} from "../kernel";

/**
 * @group Userspace
 * @category Kernel
 */
export {type Remote, type RemoteProxy} from "../kernel/rpc";

/**
 * @group Userspace
 * @category Terminal
 */
export {type UserspaceTerminal, type UserspaceKeyEvent, type UserspaceKeyEventHandler, type UserspaceKeyHandlerProps, type ReadLineBuffer, type UserspaceReadLineKeyHandler} from "../kernel/term_ctl";

/**
 * @group Userspace
 * @category Filesystem
 */
export {
    type UserspaceFileSystem,
    FSEventType,
    type FSEventHandler,
    PathNotFoundError,
    MoveDestinationDirectoryNotEmptyError,
    NonRecursiveDirectoryError,
    ReadOnlyError,
    ProtectedFileReadError
} from "../kernel/filesystem";

/**
 * @group Userspace
 * @category Processes
 */
export {
    type UserspaceProcessManager,
    type UserspaceProcessContext,
    type UserspaceOtherProcessContext,
    type UserspaceSpawnedProcessContext,
    ProcessAttachment,
    type UserspaceIPCManager,
    type IPCMessage,
    type IPCChannelListener,
    type IPCServiceOnConnectionCallback,
} from "../kernel/processes";

/**
 * @group Userspace
 * @category Windowing
 */
export {type UserspaceWindowManager, type UserspaceWindow, type UserspaceOtherWindow, type WindowEvent, type UserspaceAccessibleCompositionLayer, type ScreenSize} from "../kernel/windowing";

/**
 * @group Userspace
 * @category Shells
 */
export {AbstractShell, AbstractShellMemory, type ParentShell, type ParentShellMemory} from "../abstract_shell";

/**
 * @group Userspace
 * @category Networking
 */
export {type UserspaceNetworkManager, type UserspaceClientSocket, type UserspaceServerSocket, PortInUseError, SocketReadyState, type SocketCloseListener, type SocketDataListener, type UserspaceSocketConnectionListener, type NetworkStateChangeListener} from "../kernel/network";

/**
 * @group Userspace
 * @category Platform
 */
export {type UserspacePlatformAPI, type PlatformCapability} from "../kernel/platform";


/**
 * @group Userspace
 * @category Platform
 */
export {type StandardCapabilities, type CapabilityName, type CapabilityArgs, type CapabilityResult, type PickFilesArgs, type PlatformFile, type ShareArgs, type SayArgs, type HapticArgs, type LocationResult, type BatteryResult} from "../kernel/platform_capabilities";


/**
 * @group Userspace
 * @category Hypervisor
 */
export {type GuestSpec, type GuestInstall, type GuestRunOptions, type UserspaceGuest, type DiskInfo} from "../kernel/hypervisor";
