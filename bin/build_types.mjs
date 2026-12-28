// builds what packages install as ollieos (the types branch): the types of the kernel, and the types and code of the libs they can import (e.g. ollieos/lib/ansi)
import {execFileSync} from "node:child_process";
import {existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";

import * as esbuild from "esbuild";

import {ROOT} from "./bundle.mjs";

const TYPES_DIR = path.join(ROOT, "types");

// matches outDir in tsconfig.types.json
const EMITTED_DIR = path.join(TYPES_DIR, "emitted");

const LIB_DIR = "packages/lib/src";

// files packages import from the top level, which moved into the kernel
const TOP_LEVEL_FILES = ["types", "abstract_shell"];

// tsconfig.types.json has paths straight to our packages' source, as tsc doesn't emit types for anything it finds through node_modules
const emit_types = () => {
    const tsc_path = createRequire(import.meta.url).resolve("typescript/bin/tsc");
    execFileSync(process.execPath, [tsc_path, "-p", "tsconfig.types.json"], {cwd: ROOT, stdio: "inherit"});
};

// where a file of one of our packages ends up, without its extension (e.g. @ollieos/kernel/rpc is types/kernel/rpc/index)
const get_published_path = (package_name, import_path) => {
    for (const file_path of [import_path, path.join(import_path, "index")]) {
        if (existsSync(path.join(EMITTED_DIR, package_name, "src", `${file_path}.d.ts`))) {
            return path.join(TYPES_DIR, package_name, file_path);
        }
    }

    throw new Error(`No types were emitted for @ollieos/${path.posix.join(package_name, import_path)}. Is its package in the paths of tsconfig.types.json?`);
};

// moves packages/<name>/src/<file> to <name>/<file>. our packages aren't published, so imports of them become relative
const publish_types = () => {
    for (const file of readdirSync(EMITTED_DIR, {recursive: true})) {
        if (!file.endsWith(".d.ts")) {
            continue;
        }

        const [package_name, , ...file_path] = file.split(path.sep);
        const out_path = path.join(TYPES_DIR, package_name, ...file_path);

        const contents = readFileSync(path.join(EMITTED_DIR, file), "utf8")
            .replace(/"@ollieos\/([\w-]+)(?:\/([^"]+))?"/g, (_match, imported_package, import_path = "") => {
                const relative_path = path.relative(path.dirname(out_path), get_published_path(imported_package, import_path)).split(path.sep).join("/");
                return JSON.stringify(relative_path.startsWith(".") ? relative_path : `./${relative_path}`);
            });

        mkdirSync(path.dirname(out_path), {recursive: true});
        writeFileSync(out_path, contents);
    }

    for (const name of TOP_LEVEL_FILES) {
        writeFileSync(path.join(TYPES_DIR, `${name}.d.ts`), `export * from "./kernel/${name}";\n`);
    }

    rmSync(EMITTED_DIR, {recursive: true});
};

// the libs listed in tsconfig.types.json also get their code, next to their types
const build_libs = async () => {
    const {files} = JSON.parse(readFileSync(path.join(ROOT, "tsconfig.types.json"), "utf8"));

    await esbuild.build({
        absWorkingDir: ROOT,
        entryPoints: files.filter((file) => file.startsWith(`${LIB_DIR}/`)),
        outbase: LIB_DIR,
        outdir: "types/lib",

        // include anything else in the lib package that they import, in files they share. other packages are left for whoever uses the lib to install
        bundle: true,
        splitting: true,
        chunkNames: "[name]-[hash]",
        packages: "external",
        format: "esm",
        target: "es2020",
    });
};

rmSync(TYPES_DIR, {recursive: true, force: true});
emit_types();
publish_types();
await build_libs();
