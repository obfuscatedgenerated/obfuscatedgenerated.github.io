import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import path from "node:path";

import {build} from "esbuild";

import {raw_import_plugin, ROOT} from "../../../bin/bundle.mjs";

// native code, so it can't go in the bundle
const EXTERNAL = "canvas";

process.chdir(path.resolve(import.meta.dirname, ".."));

const read_json = (file_path) => JSON.parse(readFileSync(file_path, "utf8"));
const {version} = read_json(path.join(ROOT, "package.json"));
const {dependencies} = read_json("package.json");

mkdirSync("dist", {recursive: true});

await build({
    entryPoints: ["src/index.ts"],
    outfile: "dist/ollieos.cjs",
    bundle: true,
    platform: "node",
    define: {"process.env.OLLIEOS_BUNDLED": JSON.stringify("1")},
    target: "node22",
    external: [EXTERNAL],
    plugins: [raw_import_plugin],

    // the copy of upng inside sixel assigns this without declaring it
    banner: {js: "#!/usr/bin/env node\nvar UPNG;"},
});

writeFileSync("dist/package.json", JSON.stringify({
    name: "ollieos",
    version,
    private: true,
    bin: {ollieos: "ollieos.cjs"},
    scripts: {start: "node ollieos.cjs"},
    dependencies: {[EXTERNAL]: dependencies[EXTERNAL]},
}, null, 2));

copyFileSync("README.md", "dist/README.md");
