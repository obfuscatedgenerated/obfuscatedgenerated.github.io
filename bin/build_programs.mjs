// builds the programs of the package it is run in, or for a distro, of every package it includes. each is a single file with its metadata, ready to run on any OllieOS
// pnpm --filter @ollieos/programs-standard build:programs                  builds into the package's dist folder
// pnpm --filter @ollieos/distro-lean build:programs --outdir my_programs   builds into another folder
import {mkdirSync, writeFileSync} from "node:fs";
import path from "node:path";
import {parseArgs} from "node:util";

import * as esbuild from "esbuild";

import {add_program_headers, get_output_files, get_programs, get_programs_options} from "./bundle.mjs";

const {values: {outdir}} = parseArgs({options: {outdir: {type: "string"}}});

const package_dir = process.cwd();

// pnpm runs scripts in the package's folder, so a given path is resolved from where pnpm was run instead
const out_dir = outdir ? path.resolve(process.env.INIT_CWD ?? package_dir, outdir) : path.join(package_dir, "dist");

const programs = get_programs(package_dir);
if (Object.keys(programs).length === 0) {
    throw new Error(`${package_dir} has no programs`);
}

const files = await add_program_headers(new Map(get_output_files(await esbuild.build({...get_programs_options(programs), sourcemap: false}))));

mkdirSync(out_dir, {recursive: true});
for (const [file_path, contents] of files) {
    writeFileSync(path.join(out_dir, path.basename(file_path)), contents);
}

console.log(`Built ${files.size} programs into ${out_dir}`);
