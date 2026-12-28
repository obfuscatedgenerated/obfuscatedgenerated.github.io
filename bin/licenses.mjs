import {execFileSync} from "node:child_process";
import {readdirSync, readFileSync} from "node:fs";
import path from "node:path";

import {ROOT} from "./bundle.mjs";

// code that was copied in, so it isn't installed as a package
const ADAPTED_CODE = [
    {
        name: "rss-parser (Adapted Code)",
        license: "MIT",
        text: `MIT License

Copyright (c) 2016 Bobby Brennan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`,
    },
];

const get_license_text = (package_dir) => {
    const file_names = readdirSync(package_dir);
    const file_name = file_names.find((name) => /^(licen[cs]e|copying)/i.test(name)) ?? file_names.find((name) => /^readme/i.test(name));

    return file_name ? readFileSync(path.join(package_dir, file_name), "utf8") : "See Repository";
};

/**
 * The licences of everything the site ships, including the dependencies of dependencies.
 */
export const get_licenses = () => {
    const listed = execFileSync("pnpm", ["--filter", "@ollieos/web...", "licenses", "list", "--prod", "--json"], {
        cwd: ROOT,
        encoding: "utf8",

        // pnpm is a .cmd file on windows, which only runs in a shell
        shell: process.platform === "win32",
    });

    const packages = Object.values(JSON.parse(listed)).flat().flatMap(({name, versions, paths, license}) =>
        paths.map((package_dir, index) => ({name: `${name}@${versions[index]}`, license, text: get_license_text(package_dir)})));

    packages.sort((package_a, package_b) => package_a.name.localeCompare(package_b.name));

    return [...packages, ...ADAPTED_CODE].map(({name, license, text}) =>
        `Package: ${name}\nLicense: ${license}\n\n${text}\n\n-----------------------\n`).join("");
};
