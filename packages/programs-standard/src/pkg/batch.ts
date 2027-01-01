import {ANSI} from "@ollieos/lib/ansi";
import {parse_header} from "@ollieos/lib/program_header";
import type {KernelFuncData} from "@ollieos/kernel/types";
import type {UserspaceKernel} from "@ollieos/kernel";
import type {AbstractFileSystem, UserspaceFileSystem} from "@ollieos/kernel/filesystem";
import type {UserspaceTTY} from "@ollieos/kernel/term_ctl";
import type {Remote} from "@ollieos/kernel/rpc";
import {BIN_DIR, graph_query, is_valid_pkg_file_path, is_valid_pkg_name, LIB_DIR, PROGRAMS_MANIFEST} from "./index";

// extract from ANSI to make code less verbose
const {STYLE, PREFABS, FG} = ANSI;

interface ProgramFiles {
    js: Uint8Array;
    // only for programs without a metadata header in their code
    json?: Uint8Array;
}

/**
 * Reads a program's metadata from the header in its code, or its .json if it has no header. Null if it has neither.
 */
export const read_program_metadata = ({js, json}: ProgramFiles): {name?: unknown} | null => {
    const decoder = new TextDecoder();
    return parse_header(decoder.decode(js)) ?? (json ? JSON.parse(decoder.decode(json)) : null);
};

// a package's files for LIB_DIR/<package>/, by path inside it
type PackageFiles = Record<string, Uint8Array>;

interface InstallChanges {
    install: Record<string, ProgramFiles>;
    remove: string[];
    install_packages: Record<string, PackageFiles>;
    remove_packages: string[];
}

/**
 * Everything a pkg command changes on disk, collected so it is applied at the end. Changing BIN_DIR and LIB_DIR needs a kernel func, and collecting the changes means the user is asked once per command, not once per package.
 * The graph is updated as the command runs (later installs and removals depend on it), and restored from the snapshot if the batch can't be applied.
 */
export interface PkgBatch {
    graph_snapshot: string;
    // programs in BIN_DIR, by name
    install: Map<string, ProgramFiles>;
    remove: Set<string>;
    // package dirs in LIB_DIR, by package name. removals are applied before installs, so a package can be reinstalled in one batch
    install_packages: Map<string, PackageFiles>;
    remove_packages: Set<string>;
    // triggers and messages, run in order once BIN_DIR and LIB_DIR have been changed
    steps: (() => Promise<void>)[];
}

export const create_pkg_batch = (): PkgBatch => ({
    graph_snapshot: graph_query.snapshot(),
    install: new Map(),
    remove: new Set(),
    install_packages: new Map(),
    remove_packages: new Set(),
    steps: [],
});

/**
 * Remembers the batch and the graph as they are now.
 * @returns A function that puts them back, e.g. when part of an install fails. Anything that was in the batch already is kept.
 */
export const create_rollback = (batch: PkgBatch, fs: UserspaceFileSystem): () => Promise<void> => {
    const graph = graph_query.snapshot();
    const {install, remove, install_packages, remove_packages, steps} = batch;

    batch.install = new Map(install);
    batch.remove = new Set(remove);
    batch.install_packages = new Map(install_packages);
    batch.remove_packages = new Set(remove_packages);
    batch.steps = [...steps];

    return async () => {
        batch.install = install;
        batch.remove = remove;
        batch.install_packages = install_packages;
        batch.remove_packages = remove_packages;
        batch.steps = steps;

        await graph_query.restore(fs, graph);
    };
};

/**
 * Whether a program name is taken in BIN_DIR, counting the changes already in the batch.
 */
export const bin_name_taken = async (fs: UserspaceFileSystem, batch: PkgBatch, program_name: string): Promise<boolean> => {
    if (batch.install.has(program_name)) {
        return true;
    }

    if (batch.remove.has(program_name)) {
        return false;
    }

    return await fs.exists(`${BIN_DIR}/${program_name}.json`) || await fs.exists(`${BIN_DIR}/${program_name}.js`);
};

/**
 * Applies the batch: one kernel func request to change BIN_DIR and LIB_DIR, then the remaining steps in order. If they can't be changed, nothing else runs and the graph is restored.
 * The batch is left empty, so applying it again does nothing.
 * @returns Whether the batch was applied.
 */
export const apply_pkg_batch = async (batch: PkgBatch, kernel: Remote<UserspaceKernel>, term: Remote<UserspaceTTY>): Promise<boolean> => {
    const fs = kernel.get_fs();

    const changes: InstallChanges = {
        install: Object.fromEntries(batch.install),
        remove: [...batch.remove],
        install_packages: Object.fromEntries(batch.install_packages),
        remove_packages: [...batch.remove_packages],
    };
    const steps = batch.steps;

    batch.install = new Map();
    batch.remove = new Set();
    batch.install_packages = new Map();
    batch.remove_packages = new Set();
    batch.steps = [];

    const install_names = Object.keys(changes.install);
    const install_package_names = Object.keys(changes.install_packages);
    if (install_names.length > 0 || changes.remove.length > 0 || install_package_names.length > 0 || changes.remove_packages.length > 0) {
        const summary: string[] = [];
        if (changes.remove_packages.length > 0) {
            summary.push(`remove ${changes.remove_packages.join(", ")}`);
        }

        if (install_package_names.length > 0) {
            summary.push(`install ${install_package_names.join(", ")}`);
        }

        const program_summary: string[] = [];
        if (changes.remove.length > 0) {
            program_summary.push(`removing ${changes.remove.join(", ")}`);
        }

        if (install_names.length > 0) {
            program_summary.push(`adding ${install_names.join(", ")}`);
        }

        const programs_note = program_summary.length > 0 ? ` (programs: ${program_summary.join("; ")})` : "";

        term.writeln(`${FG.yellow}Updating installed packages...${STYLE.reset_all}`);

        try {
            await kernel.request_kernel_func("apply_changes", `Change installed packages: ${summary.join(", then ")}${programs_note}`, changes);
        } catch (e) {
            if (e.name === "NotAllowedError") {
                term.writeln(`${PREFABS.error}Permission to change installed packages was denied. No packages were changed.${STYLE.reset_all}`);
            } else {
                term.writeln(`${PREFABS.error}Failed to change installed packages: ${e.message}. No packages were changed.${STYLE.reset_all}`);
            }

            await graph_query.restore(fs, batch.graph_snapshot);
            return false;
        }
    }

    for (const step of steps) {
        await step();
    }

    batch.graph_snapshot = graph_query.snapshot();
    return true;
};

const is_valid_program_name = (name: unknown): name is string =>
    typeof name === "string" &&
    name !== "" &&
    name !== "." &&
    name !== ".." &&
    !name.includes("/") &&
    !name.includes("\\") &&
    // these names would collide with the files pkg writes into the package dir
    !["pkg", "meta", PROGRAMS_MANIFEST.replace(/\.json$/, "")].includes(name);

// adds every file in a directory to the map, by its absolute path
const read_dir_into = async (fs: AbstractFileSystem, dir: string, files: Map<string, Uint8Array>) => {
    for (const entry of await fs.list_dir(dir)) {
        const entry_path = fs.join(dir, entry);

        if (await fs.dir_exists(entry_path)) {
            await read_dir_into(fs, entry_path, files);
        } else {
            files.set(entry_path, await fs.read_file(entry_path, true) as Uint8Array);
        }
    }
};

export const kernel_funcs = {
    // the only part of pkg that runs in kernel space. userspace can't write BIN_DIR, as programs there can be started with privilege by name, or LIB_DIR, as those programs trust what their package ships
    apply_changes: async ({kernel}: KernelFuncData, input: InstallChanges) => {
        // pkg's userspace side handles downloaded data, so its input is checked again in full before anything changes
        const is_record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
        if (!is_record(input) || !is_record(input.install) || !Array.isArray(input.remove) || !is_record(input.install_packages) || !Array.isArray(input.remove_packages)) {
            throw new TypeError("apply_changes expects programs and packages to install and names of each to remove");
        }

        const remove = input.remove;
        const install = Object.entries(input.install);
        const remove_packages = input.remove_packages;
        const install_packages = Object.entries(input.install_packages);

        for (const pkg of remove_packages) {
            if (typeof pkg !== "string" || !is_valid_pkg_name(pkg)) {
                throw new Error(`Illegal package name '${String(pkg)}'`);
            }
        }

        for (const [pkg, files] of install_packages) {
            if (!is_valid_pkg_name(pkg)) {
                throw new Error(`Illegal package name '${pkg}'`);
            }

            if (!is_record(files)) {
                throw new TypeError(`Package '${pkg}' must have its files`);
            }

            for (const [file, contents] of Object.entries(files)) {
                if (!is_valid_pkg_file_path(file)) {
                    throw new Error(`Illegal file path '${file}' in package '${pkg}'`);
                }

                if (!(contents instanceof Uint8Array)) {
                    throw new TypeError(`File '${file}' in package '${pkg}' must have contents`);
                }
            }
        }

        for (const name of remove) {
            if (!is_valid_program_name(name)) {
                throw new Error(`Illegal program name '${String(name)}'`);
            }
        }

        const fs = kernel.get_fs();

        for (const [name, files] of install) {
            if (!is_valid_program_name(name)) {
                throw new Error(`Illegal program name '${name}'`);
            }

            if (!(files?.js instanceof Uint8Array) || (files.json !== undefined && !(files.json instanceof Uint8Array))) {
                throw new TypeError(`Program '${name}' must have .js contents, and .json contents if it has any`);
            }

            let metadata: {name?: unknown} | null;
            try {
                metadata = read_program_metadata(files);
            } catch {
                throw new Error(`Program metadata for '${name}' is not valid JSON`);
            }

            if (!metadata) {
                throw new Error(`Program '${name}' has no metadata`);
            }

            if (metadata.name !== name) {
                throw new Error(`Program metadata for '${name}' has a different name`);
            }

            if (await fs.exists(`/bin/${name}.json`)) {
                throw new Error(`Program '${name}' conflicts with a builtin program`);
            }

            const taken = await fs.exists(`${BIN_DIR}/${name}.json`) || await fs.exists(`${BIN_DIR}/${name}.js`);
            if (taken && !remove.includes(name)) {
                throw new Error(`Program '${name}' is already provided by another package`);
            }
        }

        // everything this can touch is kept in memory, so it can be put back if a change fails (e.g. the disk is full)
        const program_files = [...new Set([...remove, ...Object.keys(input.install)])].flatMap((name) => [`${BIN_DIR}/${name}.js`, `${BIN_DIR}/${name}.json`]);
        const package_dirs = [...new Set([...remove_packages, ...Object.keys(input.install_packages)])].map((pkg) => `${LIB_DIR}/${pkg}`);

        const old_files = new Map<string, Uint8Array>();
        for (const file of program_files) {
            if (await fs.exists(file)) {
                old_files.set(file, await fs.read_file(file, true) as Uint8Array);
            }
        }

        for (const dir of package_dirs) {
            if (await fs.dir_exists(dir)) {
                await read_dir_into(fs, dir, old_files);
            }
        }

        try {
            if (!(await fs.dir_exists(BIN_DIR))) {
                await fs.make_dir(BIN_DIR);
            }

            for (const name of remove) {
                for (const file of [`${name}.js`, `${name}.json`]) {
                    if (await fs.exists(`${BIN_DIR}/${file}`)) {
                        await fs.delete_file(`${BIN_DIR}/${file}`);
                    }
                }
            }

            for (const pkg of remove_packages) {
                if (await fs.dir_exists(`${LIB_DIR}/${pkg}`)) {
                    await fs.delete_dir(`${LIB_DIR}/${pkg}`, true);
                }
            }

            for (const [pkg, files] of install_packages) {
                const pkg_dir = `${LIB_DIR}/${pkg}`;
                await fs.make_dir(pkg_dir);

                for (const [file, contents] of Object.entries(files)) {
                    await fs.write_file(`${pkg_dir}/${file}`, contents, true);
                }
            }

            for (const [name, files] of install) {
                await fs.write_file(`${BIN_DIR}/${name}.js`, files.js, true);

                if (files.json) {
                    await fs.write_file(`${BIN_DIR}/${name}.json`, files.json, true);
                }
            }
        } catch (e) {
            // the new files go first, so there is always space for the old ones
            for (const file of program_files) {
                if (await fs.exists(file)) {
                    await fs.delete_file(file);
                }
            }

            for (const dir of package_dirs) {
                if (await fs.dir_exists(dir)) {
                    await fs.delete_dir(dir, true);
                }
            }

            for (const [file, contents] of old_files) {
                await fs.write_file(file, contents, true);
            }

            throw e;
        }
    },
};
