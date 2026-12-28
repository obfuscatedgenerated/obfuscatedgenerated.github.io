// node bin/release_notes.mjs <folder>   writes title.txt and notes.md there, for the github release of the current version
import {readFileSync, writeFileSync} from "node:fs";
import path from "node:path";

import {ROOT} from "./bundle.mjs";

const [out_dir] = process.argv.slice(2);
if (!out_dir) {
    throw new Error("Usage: node release_notes.mjs <folder>");
}

const {version} = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));

// each version in the changelog starts with "## <version>: <name>". small releases often aren't in it, so they only get the downloads
const get_changelog_entry = () => {
    const changelog = readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8").replaceAll("\r\n", "\n");

    for (const section of changelog.split(/^## /m).slice(1)) {
        const [heading, ...lines] = section.split("\n");
        const [entry_version, ...name] = heading.split(": ");

        if (entry_version.trim() === version) {
            return {name: name.join(": ").trim(), text: lines.join("\n").trim()};
        }
    }

    return {name: "", text: ""};
};

// make_altstore_source.py leaves out everything from this heading on
const downloads = `## Downloads

- **Web:** nothing to download, it's at [ollieg.codes](https://ollieg.codes). To host it yourself, use \`OllieOS-web-${version}.zip\`.
- **iOS:** add the [AltStore source](https://altdirect.app/?url=https://ollieg.codes/altstore.json), or sideload \`OllieOS-ios-${version}.ipa\`. It is unsigned, so your sideloading tool has to sign it.
- **Node.js:** runs from the source, see [apps/node](https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io/tree/v${version}/apps/node).
`;

const {name, text} = get_changelog_entry();
writeFileSync(path.join(out_dir, "title.txt"), name ? `OllieOS ${version}: ${name}` : `OllieOS ${version}`);
writeFileSync(path.join(out_dir, "notes.md"), text ? `${text}\n\n${downloads}` : downloads);
