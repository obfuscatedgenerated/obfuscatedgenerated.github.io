import type { Program } from "@ollieos/kernel/types";

import { ANSI, NEWLINE } from "@ollieos/lib/ansi";
import { read_zip, safe_path_parts } from "@ollieos/lib/archive";

import { exec } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import path from "node:path";

const LATEST_RELEASE_URL = "https://api.github.com/repos/obfuscatedgenerated/obfuscatedgenerated.github.io/releases/latest";

const exec_async = promisify(exec);

// updates a clone of the repo
const update_from_git = async () => {
    const { stdout } = await exec_async("git pull --ff-only && pnpm install", { cwd: path.join(__dirname, "..", "..") });
    return stdout;
};

// updates an unzipped release, which is the folder the bundle is in. returns null if it's already the latest
const update_from_release = async (current_version: string) => {
    const release_response = await fetch(LATEST_RELEASE_URL);
    if (!release_response.ok) {
        throw new Error(`Couldn't check for updates: ${release_response.status} ${release_response.statusText}`);
    }

    const release = await release_response.json() as { tag_name: string, assets: { name: string, browser_download_url: string }[] };
    if (release.tag_name === `v${current_version}`) {
        return null;
    }

    const asset = release.assets.find(({ name }) => name.startsWith("OllieOS-node-") && name.endsWith(".zip"));
    if (!asset) {
        throw new Error(`${release.tag_name} doesn't have a Node version to download.`);
    }

    const zip_response = await fetch(asset.browser_download_url);
    if (!zip_response.ok) {
        throw new Error(`Couldn't download ${asset.name}: ${zip_response.status} ${zip_response.statusText}`);
    }

    // everything is read before anything is written, so a bad download doesn't leave half an update
    const files: { file_path: string, data: Uint8Array }[] = [];
    for (const entry of read_zip(new Uint8Array(await zip_response.arrayBuffer()))) {
        const parts = safe_path_parts(entry.path);

        if (!entry.is_dir && parts) {
            files.push({ file_path: path.join(__dirname, ...parts), data: await entry.read() });
        }
    }

    for (const { file_path, data } of files) {
        await mkdir(path.dirname(file_path), { recursive: true });
        await writeFile(file_path, data);
    }

    const { stdout } = await exec_async("npm install", { cwd: __dirname });
    return `Updated to ${release.tag_name}.${NEWLINE}${stdout}`;
};

export default {
    name: "update",
    description: "[Node tools] Updates OllieOS to the latest version.",
    usage_suffix: "",
    arg_descriptions: {},
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { term, kernel } = data;

        // extract from ansi to make code less verbose
        const { PREFABS, STYLE, FG } = ANSI;

        term.writeln("Updating OllieOS...");

        try {
            const output = process.env.OLLIEOS_BUNDLED
                ? await update_from_release(kernel.get_env_info().version)
                : await update_from_git();

            if (output === null) {
                term.writeln("Already on the latest version.");
                return 0;
            }

            term.writeln(output);
            term.writeln(`${FG.green}OllieOS updated successfully.`);
            term.writeln(`Please restart OllieOS to apply the changes.${STYLE.reset_all}`);
            return 0;
        } catch (error) {
            term.writeln(`${PREFABS.error}Error updating OllieOS:${NEWLINE}${error}${STYLE.reset_all}`);
            return 1;
        }
    }
} as Program;
