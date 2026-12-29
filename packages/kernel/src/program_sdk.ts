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

// sdk is for building parts of the kernel, not for using them
// it has the abstract classes you extend, and the errors and constants those need

// abstract classes, errors and constants. anything else is concrete code, so isn't allowed
type SDKMember<Member> =
    Member extends new (...args: any[]) => infer Instance ? (Instance extends Error ? Member : never) :
        Member extends (...args: any[]) => unknown ? never :
            Member;

const define_sdk = <Members>(members: Members & {[Name in keyof Members]: SDKMember<Members[Name]>}): Readonly<Members> => Object.freeze(members);

// for building parts of the kernel, not for using them (that goes through kernel and process)
export const sdk = define_sdk({
    AbstractShell,
    AbstractClientSocket,
    AbstractServerSocket,
    AbstractNetworkManager,
    PortInUseError,
    SocketReadyState,
    AbstractWindow,
    AbstractWindowManager,
    AbstractPlatformAPI,
});
