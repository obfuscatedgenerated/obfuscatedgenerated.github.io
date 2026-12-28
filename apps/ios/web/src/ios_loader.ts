// builds and boots the kernel for the ios app. mirrors upstream's os_loader, with the app's own programs registered
// and the ios platform api passed to the kernel

import {ANSI, NEWLINE, word_wrap} from "@ollieos/lib/ansi";
import {Kernel, type VirtualProgram} from "@ollieos/kernel";
import * as core_programs from "@ollieos/programs-core";
import * as standard_programs from "@ollieos/programs-standard";
import * as portfolio_programs from "@ollieos/portfolio/programs";
import type {AbstractFileSystem} from "@ollieos/kernel/filesystem";
import {LocalStorageFS} from "@ollieos/platform-web/fs_impl/localstorage";
import {OPFSFileSystem} from "@ollieos/platform-web/fs_impl/opfs";
import {initial_fs_setup} from "@ollieos/kernel/initial_fs_setup";
import {DOMWindowManager} from "@ollieos/platform-web/window_impl/dom";
import {PorterBridgeNetworkManager} from "@ollieos/platform-web/network_impl/porter";
import {XTermTerminal} from "@ollieos/platform-web/term_impl/xterm";
import {WebIsoThreadManager} from "@ollieos/platform-web/isothread_impl/web";
import type {KernelFuncs, Program, ThreadFuncs} from "@ollieos/kernel/types";

import {IOSPlatformAPI} from "./ios_platform";
import * as ios_programs from "./programs/@ALL";
import {IOS_PRIVILEGE_AGENT_NAME} from "./programs/ios_privilege_agent";

const PRIVILEGE_AGENT_PATH = "/sys/privilege_agent";

export const boot_ios = async (on_init_spawned?: (kernel: Kernel) => Promise<void>) => {
    // claim the native bridge before anything else can run
    const platform = IOSPlatformAPI.claim();

    // try opfs but use localstorage if not available, or already in use
    let fs: AbstractFileSystem;
    if (!localStorage.getItem("fs") && navigator.storage && "getDirectory" in navigator.storage) {
        fs = new OPFSFileSystem();
    } else {
        fs = new LocalStorageFS();
    }

    await fs.wait_until_initialised();

    // construct virtual programs (inline kernel funcs) from upstream's built-ins, then the app's own
    const builtin_programs: Record<string, Program> = {};
    const virtual_programs = new Map<string, VirtualProgram>();

    for (const [name, module] of Object.entries({...core_programs, ...standard_programs, ...portfolio_programs, ...ios_programs})) {
        const {kernel_funcs, threads} = module as {kernel_funcs?: KernelFuncs, threads?: ThreadFuncs};

        builtin_programs[name] = module.default as Program;
        virtual_programs.set(name, {...module.default as Program, kernel_funcs, threads});
    }

    // fresh installs use face id for privilege requests when available (existing choices are left alone)
    const fresh_install = !(await fs.exists(PRIVILEGE_AGENT_PATH));

    await initial_fs_setup(fs, builtin_programs);

    if (fresh_install && platform?.supports("authenticate")) {
        await fs.write_file(PRIVILEGE_AGENT_PATH, IOS_PRIVILEGE_AGENT_NAME);
    }

    const wm = new DOMWindowManager();
    const net_manager = new PorterBridgeNetworkManager();

    // create isothread manager if workers are available
    const version = document.body.dataset.version || "unknown";
    const itm = typeof Worker !== "undefined" ? new WebIsoThreadManager(`public/script/isothread_worker.bundle.js?v=${version}`) : undefined;

    const term = new XTermTerminal({
        cursorBlink: true,
    });

    const render = <HTMLElement>document.querySelector("#terminal");
    term.open(render);
    term.fit_to_parent();

    if (window.innerWidth < 600) {
        const wrapped = word_wrap(`${ANSI.BG.red + ANSI.FG.white}Warning: The screen that the terminal is running on is rather small!${NEWLINE + NEWLINE}Some programs may not display correctly, consider using a larger screen such as a computer or tablet.${NEWLINE + NEWLINE}An alternative interface is in the works.${ANSI.STYLE.reset_all}`, term.cols);
        term.writeln(wrapped);
    }

    // disable F1 help
    window.addEventListener("keydown", (keyboard_event) => {
        if (keyboard_event.code === "F1") {
            keyboard_event.preventDefault();
        }
    });

    const kernel = new Kernel({
        term,
        fs,
        wm,
        net_manager,
        platform: platform ?? undefined,
        virtual_programs,
        isothread_manager: itm,
    });
    kernel.set_env_info(version, "ios");

    return await kernel.boot(on_init_spawned);
};
