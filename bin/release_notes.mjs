// node bin/release_notes.mjs <folder>   writes title.txt and notes.md there, for the github release of the current version
import {readFileSync, writeFileSync} from "node:fs";
import path from "node:path";

import {ROOT} from "./bundle.mjs";
import {parse_changelog} from "@ollieos/lib/changelog";

const [out_dir] = process.argv.slice(2);
if (!out_dir) {
    throw new Error("Usage: node release_notes.mjs <folder>");
}

const {version} = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));

// small releases often aren't in the changelog, so they only get the downloads
const changelog = readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8");
const entry = parse_changelog(changelog).find((changelog_entry) => changelog_entry.version === version);

// make_altstore_source.py leaves out everything from this heading on
const downloads = `## Downloads

- **Web:** nothing to download, it's at [ollieg.codes](https://ollieg.codes). To host it yourself, use \`OllieOS-web-${version}.zip\`.
- **iOS:** add the [AltStore source](https://altdirect.app/?url=https://ollieg.codes/altstore.json), or sideload \`OllieOS-ios-${version}.ipa\`. It is unsigned, so your sideloading tool has to sign it.
- **Node.js:** runs from the source, see [apps/node](https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io/tree/v${version}/apps/node).
`;

writeFileSync(path.join(out_dir, "title.txt"), entry?.name ? `OllieOS ${version}: ${entry.name}` : `OllieOS ${version}`);
writeFileSync(path.join(out_dir, "notes.md"), entry?.content ? `${entry.content}\n\n${downloads}` : downloads);
