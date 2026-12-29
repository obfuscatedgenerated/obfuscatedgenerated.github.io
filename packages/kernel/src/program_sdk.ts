import {AbstractShell} from "./abstract_shell";
//import {AbstractFileSystem} from "./filesystem";
import {
    AbstractClientSocket,
    AbstractNetworkManager,
    AbstractServerSocket,
    PortInUseError,
    SocketReadyState
} from "./network";
import {AbstractWindow, AbstractWindowManager} from "./windowing";
import {AbstractPlatformAPI} from "./platform";

export const sdk = Object.freeze({
    AbstractShell,
    //AbstractFileSystem,
    AbstractClientSocket,
    AbstractServerSocket,
    AbstractNetworkManager,
    PortInUseError,
    SocketReadyState,
    AbstractWindow,
    AbstractWindowManager,
    AbstractPlatformAPI,
});
