// writes the code of the libs packages can import (e.g. ollieos/lib/ansi) next to their types. they are the src/lib files listed in tsconfig.types.json
import {readFileSync} from "node:fs";
import path from "node:path";

import * as esbuild from "esbuild";

import {ROOT} from "./bundle.mjs";

const {files} = JSON.parse(readFileSync(path.join(ROOT, "tsconfig.types.json"), "utf8"));

await esbuild.build({
    absWorkingDir: ROOT,
    entryPoints: files.filter((file) => file.startsWith("src/lib/")),
    outbase: "src",
    outdir: "types",

    // include anything else in src that they import, in files they share. packages are left for whoever uses the lib to install
    bundle: true,
    splitting: true,
    chunkNames: "lib/[name]-[hash]",
    packages: "external",
    format: "esm",
    target: "es2020",
});
