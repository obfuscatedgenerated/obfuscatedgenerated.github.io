import {execFileSync, spawnSync} from "node:child_process";
import {existsSync, mkdirSync} from "node:fs";
import path from "node:path";

const QEMU = "qemu-system-x86_64";
const CODE_FILE = "edk2-x86_64-code.fd";
const VARS_FILE = "edk2-i386-vars.fd";

process.chdir(path.resolve(import.meta.dirname, ".."));

const share_dirs = execFileSync(QEMU, ["-L", "help"], {encoding: "utf8"}).split(/\r?\n/).filter(Boolean);
const firmware_dir = share_dirs.find((dir) => existsSync(path.join(dir, CODE_FILE)));

if (!firmware_dir) {
    throw new Error(`Couldn't find ${CODE_FILE} in: ${share_dirs.join(", ")}`);
}

mkdirSync("esp", {recursive: true});

const {status, error} = spawnSync(QEMU, [
    "-m", "512",
    "-drive", `if=pflash,format=raw,readonly=on,file=${path.join(firmware_dir, CODE_FILE)}`,
    "-drive", `if=pflash,format=raw,snapshot=on,file=${path.join(firmware_dir, VARS_FILE)}`,
    // writes to folder are buggy, will use temporary for writes (survives reboot but not qemu closure)
    "-drive", "format=raw,snapshot=on,file=fat:esp",
    "-serial", "stdio",
], {stdio: "inherit"});

if (error) {
    throw error;
}

process.exitCode = status ?? 1;
