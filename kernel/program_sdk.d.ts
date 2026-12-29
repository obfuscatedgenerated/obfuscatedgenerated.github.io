import { AbstractShell } from "./abstract_shell";
import { AbstractClientSocket, AbstractNetworkManager, AbstractServerSocket, PortInUseError, SocketReadyState } from "./network";
import { TTY } from "./term_ctl";
import { AbstractWindow, AbstractWindowManager } from "./windowing";
import { AbstractPlatformAPI } from "./platform";
export declare const sdk: Readonly<{
    AbstractShell: typeof AbstractShell;
    AbstractClientSocket: typeof AbstractClientSocket;
    AbstractServerSocket: typeof AbstractServerSocket;
    AbstractNetworkManager: typeof AbstractNetworkManager;
    PortInUseError: typeof PortInUseError;
    SocketReadyState: typeof SocketReadyState;
    TTY: typeof TTY;
    AbstractWindow: typeof AbstractWindow;
    AbstractWindowManager: typeof AbstractWindowManager;
    AbstractPlatformAPI: typeof AbstractPlatformAPI;
}>;
