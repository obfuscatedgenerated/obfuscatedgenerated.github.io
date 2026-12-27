// builds the app's own boot entry against the upstream ollieos source in build/ollieos (cloned by build.sh).
// tools and dependencies come from upstream's node_modules so versions always match the os being built
import {mkdirSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";
import {pathToFileURL} from "node:url";

const upstream_dir = path.resolve(import.meta.dirname, "../build/ollieos");
const import_file = (file_path) => import(pathToFileURL(file_path).href);

const {get_main_options, get_output_files, get_worker_options} = await import_file(path.join(upstream_dir, "bin/bundle.mjs"));
const esbuild = await import_file(createRequire(path.join(upstream_dir, "package.json")).resolve("esbuild"));

const [out_dir] = process.argv.slice(2);
if (!out_dir) {
    throw new Error("Usage: node build.mjs <folder of the site>");
}

const main_options = get_main_options({entry: path.join(import.meta.dirname, "src/index.ts")});

const results = await Promise.all([
    esbuild.build({
        ...main_options,
        alias: {ollieos: upstream_dir},
        nodePaths: [path.join(upstream_dir, "node_modules")],
    }),
    esbuild.build(get_worker_options()),
]);

for (const [file_path, contents] of results.flatMap(get_output_files)) {
    if (file_path.endsWith(".map")) {
        continue;
    }

    const out_path = path.join(out_dir, file_path);
    mkdirSync(path.dirname(out_path), {recursive: true});
    writeFileSync(out_path, contents);
}
