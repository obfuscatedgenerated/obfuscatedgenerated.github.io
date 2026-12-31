// how each part of the os is bundled. the ios port uses this too, with its own entry point
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");

// ?raw imports a file as a string
export const raw_import_plugin = {
    name: "raw_import",
    setup(build) {
        build.onResolve({filter: /\?raw$/}, async ({path: import_path, importer, resolveDir, kind}) => {
            const resolved = await build.resolve(import_path.slice(0, -"?raw".length), {importer, resolveDir, kind});
            return {path: resolved.path, namespace: "raw", errors: resolved.errors};
        });

        build.onLoad({filter: /.*/, namespace: "raw"}, ({path: file_path}) => ({
            contents: readFileSync(file_path, "utf8"),
            loader: "text",
            watchFiles: [file_path],
        }));
    },
};

const get_shared_options = (dev) => ({
    absWorkingDir: ROOT,
    bundle: true,
    write: false,
    metafile: true,
    platform: "browser",
    target: "esnext",
    minify: !dev,
    sourcemap: "external",
    define: {"process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production")},

    // these are all in 3rdpartylicenses.txt
    legalComments: "none",

    // the copy of upng inside sixel assigns this without declaring it, which throws in modules
    banner: {js: "var UPNG;"},
    plugins: [raw_import_plugin],
});

/**
 * The page's code. The boot screen loads first, then the os in its own chunk.
 */
export const get_main_options = ({entry = "apps/web/src/index.ts", dev = false} = {}) => ({
    ...get_shared_options(dev),
    entryPoints: {"main.bundle": entry},
    outdir: "public/script",
    format: "esm",
    splitting: true,
    chunkNames: "[name].[hash].chunk",
});

/**
 * The worker programs run in. It is started from a blob, so it has to be a single file that imports nothing.
 */
export const get_worker_options = ({dev = false} = {}) => ({
    ...get_shared_options(dev),
    entryPoints: {"isothread_worker.bundle": "packages/platform-web/src/isothread_impl/web_worker/worker.ts"},
    outdir: "public/script",
    format: "iife",
});

/**
 * Builds each program into a single module.
 * @param programs The entry point of each program, by name.
 */
export const get_programs_options = (programs, {dev = false} = {}) => ({
    ...get_shared_options(dev),
    entryPoints: programs,
    outdir: "public/bin",
    format: "esm",
});

/**
 * The entry point of each builtin, by name. Every builtin is listed in the index of its package.
 */
export const get_builtins = () => {
    const builtins = {};
    for (const programs_dir of ["programs-core/src", "programs-standard/src", "portfolio/src/programs"]) {
        const src_dir = path.join(ROOT, "packages", programs_dir);
        const index = readFileSync(path.join(src_dir, "index.ts"), "utf8");

        for (const [, name, import_path] of index.matchAll(/^export \* as (\w+) from "(.+)";\r?$/gm)) {
            builtins[name] = path.join(src_dir, import_path);
        }
    }

    return builtins;
};

/**
 * A hash of each builtin's code, so the os only fetches the ones that changed.
 * @param files The built files, by path in the site.
 */
export const get_builtin_manifest = (files) => {
    const hashes = {};
    for (const [file_path, contents] of files) {
        if (file_path.startsWith("public/bin/") && file_path.endsWith(".js")) {
            hashes[path.basename(file_path, ".js")] = createHash("sha256").update(contents).digest("hex").slice(0, 16);
        }
    }

    return JSON.stringify(hashes, null, 2);
};

/**
 * The files of a build, by path in the site.
 */
export const get_output_files = (result) =>
    result.outputFiles.map(({path: file_path, contents}) => [path.relative(ROOT, file_path).split(path.sep).join("/"), Buffer.from(contents)]);
