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
 * The worker the kernels of virtual machines run in, which is also started from a blob. Only fetched once one is started.
 */
export const get_guest_kernel_options = ({entry = "apps/web/src/guest_kernel.ts", dev = false} = {}) => ({
    ...get_shared_options(dev),
    entryPoints: {"guest_kernel.bundle": entry},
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

const read_package = (package_dir) => JSON.parse(readFileSync(path.join(package_dir, "package.json"), "utf8"));

/**
 * The entry point of each program in a package, by name. A package of programs says where its index is with "ollieos.programs" in its package.json, and every program is listed there. For any other package (e.g. a distro), it is the programs of the packages it depends on.
 */
export const get_programs = (package_dir) => {
    const {ollieos, dependencies = {}} = read_package(package_dir);

    if (!ollieos?.programs) {
        const program_packages = Object.keys(dependencies)
            .filter((name) => name.startsWith("@ollieos/"))
            .map((name) => path.join(ROOT, "packages", name.slice("@ollieos/".length)))
            .filter((dependency_dir) => read_package(dependency_dir).ollieos?.programs);

        return Object.assign({}, ...program_packages.map(get_programs));
    }

    const index_path = path.join(package_dir, ollieos.programs);
    const index = readFileSync(index_path, "utf8");

    const programs = {};
    for (const [, name, import_path] of index.matchAll(/^export \* as (\w+) from "(.+)";\r?$/gm)) {
        programs[name] = path.join(path.dirname(index_path), import_path);
    }

    return programs;
};

/**
 * Puts each program's metadata in a header at the top of its code, where the kernel reads it from (see packages/lib/src/program_header.ts). The metadata comes from running the built program, so programs can't touch the page outside of their functions.
 * @param files The built files, by path in the site.
 */
export const add_program_headers = async (files) => {
    for (const [file_path, contents] of files) {
        if (!file_path.endsWith(".js")) {
            continue;
        }

        const name = path.basename(file_path, ".js");
        const {default: program} = await import(`data:text/javascript;base64,${contents.toString("base64")}`);
        if (program?.name !== name) {
            throw new Error(`${name} must default export a program of that name, got ${program?.name}`);
        }

        // json reads \/ as /, and it stops a */ or a closing tag in the metadata from ending the header early
        const metadata = JSON.stringify({...program, main: undefined, completion: undefined}).replaceAll("/", "\\/");
        files.set(file_path, Buffer.concat([Buffer.from(`/*<ollieos>${metadata}</ollieos>*/\n`), contents]));

        // the header is a line of its own, so move the source map down a line to match
        const map_path = `${file_path}.map`;
        if (files.has(map_path)) {
            const source_map = JSON.parse(files.get(map_path).toString());
            files.set(map_path, Buffer.from(JSON.stringify({...source_map, mappings: `;${source_map.mappings}`})));
        }
    }

    return files;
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
