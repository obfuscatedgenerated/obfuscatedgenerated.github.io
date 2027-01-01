// builds the app's own boot entry, the same way as the site's
import {mkdirSync, writeFileSync} from "node:fs";
import path from "node:path";

import * as esbuild from "esbuild";

import {get_guest_kernel_options, get_main_options, get_output_files, get_worker_options} from "../../../bin/bundle.mjs";

const [out_dir] = process.argv.slice(2);
if (!out_dir) {
    throw new Error("Usage: node build.mjs <folder of the site>");
}

const results = await Promise.all([
    esbuild.build(get_main_options({entry: path.join(import.meta.dirname, "src/index.ts")})),
    esbuild.build(get_worker_options()),
    esbuild.build(get_guest_kernel_options({entry: path.join(import.meta.dirname, "src/guest_kernel.ts")})),
]);

for (const [file_path, contents] of results.flatMap(get_output_files)) {
    if (file_path.endsWith(".map")) {
        continue;
    }

    const out_path = path.join(out_dir, file_path);
    mkdirSync(path.dirname(out_path), {recursive: true});
    writeFileSync(out_path, contents);
}
