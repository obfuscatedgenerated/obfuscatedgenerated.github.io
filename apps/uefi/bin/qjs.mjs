import {spawnSync} from "node:child_process";
import {existsSync, mkdirSync, renameSync, writeFileSync} from "node:fs";
import path from "node:path";

const QUICKJS_VERSION = "v0.19.0";

const BINARIES = {
    "win32-x64": "qjs-windows-x86_64.exe",
    "linux-x64": "qjs-linux-x86_64",
    "linux-arm64": "qjs-linux-aarch64",
    "darwin-x64": "qjs-darwin-x86_64",
    "darwin-arm64": "qjs-darwin-arm64",
};

process.chdir(path.resolve(import.meta.dirname, ".."));

const platform = `${process.platform}-${process.arch}`;
const binary = BINARIES[platform];

if (!binary) {
    throw new Error(`No QuickJS build for ${platform}`);
}

const cache_dir = path.resolve(".cache", QUICKJS_VERSION);
const qjs = path.join(cache_dir, binary);

if (!existsSync(qjs)) {
    console.log(`Downloading QuickJS ${QUICKJS_VERSION}...`);

    const response = await fetch(`https://github.com/quickjs-ng/quickjs/releases/download/${QUICKJS_VERSION}/${binary}`);
    if (!response.ok) {
        throw new Error(`Couldn't download QuickJS: ${response.status} ${response.statusText}`);
    }

    mkdirSync(cache_dir, {recursive: true});

    const partial_file = `${qjs}.partial`;
    writeFileSync(partial_file, Buffer.from(await response.arrayBuffer()), {mode: 0o755});
    renameSync(partial_file, qjs);
}

const {status, error} = spawnSync(qjs, ["--module", "dist/ollieos.js"], {stdio: "inherit"});

if (error) {
    throw error;
}

process.exitCode = status ?? 1;