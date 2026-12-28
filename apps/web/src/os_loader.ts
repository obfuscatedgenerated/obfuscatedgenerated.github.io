import {ANSI, word_wrap} from "@ollieos/lib/ansi";

import {Kernel, VirtualProgram} from "@ollieos/kernel";

import type {AbstractFileSystem} from "@ollieos/kernel/filesystem";
import { LocalStorageFS } from "@ollieos/platform-web/fs_impl/localstorage";
import { OPFSFileSystem } from "@ollieos/platform-web/fs_impl/opfs";
import { initial_fs_setup } from "@ollieos/kernel/initial_fs_setup";
import {type BuiltinCodeSource, sync_builtin_code} from "./builtin_code";

import {DOMWindowManager} from "@ollieos/platform-web/window_impl/dom";

import {PorterBridgeNetworkManager} from "@ollieos/platform-web/network_impl/porter";
import {XTermTerminal} from "@ollieos/platform-web/term_impl/xterm";

import * as core_programs from "@ollieos/programs-core";
import * as standard_programs from "@ollieos/programs-standard";
import * as portfolio_programs from "@ollieos/portfolio/programs";

import {WebIsoThreadManager} from "@ollieos/platform-web/isothread_impl/web";
import {WebPlatformAPI} from "@ollieos/platform-web/platform_impl/web";
import {KernelFuncs, Program, ThreadFuncs} from "@ollieos/kernel/types";

// builtins are built as their own bundles into public/bin, with a manifest of their hashes
const web_builtin_code_source = (version: string): BuiltinCodeSource => ({
    get_manifest: async () => {
        // dev builds don't change the version, so the manifest is always revalidated
        const response = await fetch(`public/bin/manifest.json?v=${version}`, {cache: "no-cache"});
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return await response.json();
    },
    get_code: async (name, hash, refetch) => {
        const response = await fetch(`public/bin/${name}.js?h=${hash}`, refetch ? {cache: "reload"} : {});
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return await response.text();
    },
});

export const boot_os = async (on_init_spawned?: (kernel: Kernel) => Promise<void>) => {
    const version = document.body.dataset.version || "unknown";

    // create a filesystem
    // try opfs but use localstorage if not available, or already in use
    // TODO migrate from localstorage to opfs automatically
    let fs: AbstractFileSystem;
    if (!localStorage.getItem("fs") && navigator.storage && "getDirectory" in navigator.storage) {
        fs = new OPFSFileSystem();
    } else {
        fs = new LocalStorageFS();
    }

    await fs.wait_until_initialised();

    // construct virtual programs (inline kernel funcs)
    const builtin_programs: Record<string, Program> = {};
    const virtual_programs = new Map<string, VirtualProgram>();

    for (const [name, module] of Object.entries({...core_programs, ...standard_programs, ...portfolio_programs})) {
        const {kernel_funcs, threads} = module as {kernel_funcs?: KernelFuncs, threads?: ThreadFuncs};

        builtin_programs[name] = module.default;
        virtual_programs.set(name, {...module.default, kernel_funcs, threads});
    }

    // create initial files
    await initial_fs_setup(fs, builtin_programs);

    // put the code of builtins that can run isolated into /bin
    const update_builtin_code = () => sync_builtin_code(fs, builtin_programs, web_builtin_code_source(version));
    await update_builtin_code();

    let stop_listening_for_changes: (() => void) | undefined;
    if (process.env.NODE_ENV === "development") {
        const {listen_for_changes} = await import("./dev_reload");
        stop_listening_for_changes = listen_for_changes(update_builtin_code);
    }

    // create a dom window manager
    const wm = new DOMWindowManager();

    // create network manager
    const net_manager = new PorterBridgeNetworkManager();

    // create isothread manager if workers are available
    const itm = typeof Worker !== "undefined" ? new WebIsoThreadManager(`public/script/isothread_worker.bundle.js?v=${version}`) : undefined;

    // create a terminal using the registry and filesystem
    const term = new XTermTerminal({
        cursorBlink: true,
    });

    // the main terminal's title is the page's title, falling back to the original when cleared
    const page_title = document.title;
    term.on_title_change((title) => {
        document.title = title || page_title;
    });

    // wire up drag n drop
    term.attach_default_file_drop(fs);

    // open the terminal
    const render = <HTMLElement>document.querySelector("#terminal");
    term.open(render);
    term.fit_to_parent();


    // if this is a small screen, show a message
    if (window.innerWidth < 600) {
        const wrapped = word_wrap(`${ANSI.BG.red + ANSI.FG.white}Warning: The screen that the terminal is running on is rather small!\n\nSome programs may not display correctly, consider using a larger screen such as a computer or tablet.\n\nAn alternative interface is in the works.${ANSI.STYLE.reset_all}`, term.cols);
        term.writeln(wrapped);
    }

    const f1_disable = (e: KeyboardEvent) => {
        if (e.code === "F1") {
            e.preventDefault();
        }
    }

    const block_drop = (e: DragEvent) => {
        // the terminal already accepted it
        if (e.defaultPrevented) {
            return;
        }

        e.preventDefault();

        if (e.dataTransfer) {
            e.dataTransfer.dropEffect = "none";
        }
    };


    // disable F1 help
    window.addEventListener("keydown", f1_disable);

    // disable drag n drop
    document.addEventListener("dragover", block_drop);
    document.addEventListener("drop", block_drop);

    // create the kernel
    const kernel = new Kernel({
        term,
        fs,
        wm,
        net_manager,
        platform: new WebPlatformAPI(),
        virtual_programs,
        isothread_manager: itm
    });
    kernel.set_env_info(version, "web");

    // boot the kernel and check for a false return (indicating boot failure). should probably never return true as the os should hopefully always run!
    const end_reason = await kernel.boot(on_init_spawned);

    // clear side effects
    stop_listening_for_changes?.();
    window.removeEventListener("keydown", f1_disable);
    document.removeEventListener("dragover", block_drop);
    document.removeEventListener("drop", block_drop);
    term.dispose();

    return end_reason;
}
