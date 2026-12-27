export * as ignition from "../programs-core/src/system/ignition";
export * as jetty from "../programs-core/src/system/jetty";
export * as ash from "../programs-core/src/ash";
export * as default_privilege_agent from "../programs-core/src/system/default_privilege_agent";
export * as recovery from "../programs-core/src/system/recovery";

export * as help from "../programs-core/src/utils/help";
export * as shutdown from "../programs-core/src/system/shutdown";
export * as clear from "../programs-core/src/utils/clear";
export * as echo from "../programs-core/src/utils/echo";
export * as unset from "../programs-core/src/ash/builtins/unset";
export * as ls from "../programs-core/src/utils/ls";
export * as cd from "../programs-core/src/ash/builtins/cd";
export * as pwd from "../programs-core/src/utils/pwd";
export * as edit from "./edit";
export * as webget from "./webget";
export * as cat from "../programs-core/src/utils/cat";
export * as hex from "./hex";
export * as mefetch from "./mefetch";
export * as selfdestruct from "../programs-core/src/system/selfdestruct";
export * as imagine from "./imagine";
export * as ascmagine from "./ascmagine";
export * as rm from "../programs-core/src/utils/rm";
export * as bugreport from "./bugreport";
export * as repo from "./repo";
export * as rss from "./rss";
export * as tour from "./tour";
export * as pkg from "./pkg";
export * as touch from "../programs-core/src/utils/touch";
export * as mkdir from "../programs-core/src/utils/mkdir";
export * as mv from "../programs-core/src/utils/mv";
export * as window from "./window";
export * as alias from "../programs-core/src/ash/builtins/alias";
export * as unalias from "../programs-core/src/ash/builtins/unalias";
export * as ps from "../programs-core/src/utils/ps";
export * as kill from "../programs-core/src/utils/kill";
export * as spark from "../programs-core/src/system/spark";
export * as hello_http from "./hello_http";
export * as finger from "./finger";
export * as vm from "./vm";
export * as mdcat from "./mdcat";

export * as zip from "./zip";
export * as unzip from "./unzip";

export * as upload from "./upload";
export * as download from "./download";

export * as telnetd from "./services/telnetd";
export * as fingerd from "./services/fingerd";
export * as sshd from "./services/sshd";

// shhhhh!
export * as ipc_bg_test from "./ipc_bg_test";
export * as ipc_fg_test from "./ipc_fg_test";

export * as windowed_terminal from "./windowed_terminal";

export * as trigger_create_trigger from "./pkg/triggers/create_trigger";
export * as trigger_remove_trigger from "./pkg/triggers/remove_trigger";

// TODO: copy program
// TODO: video player from files or youtube using ascii video streaming or some super duper optimised sixel
// TODO: bonus programs such as the video player can be packages now! i think everything else should stay embedded
