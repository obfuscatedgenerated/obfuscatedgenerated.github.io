// node bin/build.mjs         builds the whole site into dist
// node bin/build.mjs --dev   serves the site from memory on port 3005, rebuilding as files change
import {cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync} from "node:fs";
import path from "node:path";

import * as esbuild from "esbuild";

import {add_program_headers, get_builtin_manifest, get_guest_kernel_options, get_main_options, get_output_files, get_programs, get_programs_options, get_worker_options, ROOT} from "./bundle.mjs";
import {get_licenses} from "./licenses.mjs";
import {read_file_in, serve} from "./serve.mjs";

const DIST_DIR = path.join(ROOT, "dist");
const WEB_DIR = path.join(ROOT, "apps/web");

// the builtins are the programs of the distro the site uses
const DISTRO_DIR = path.join(ROOT, "packages/distro-full");

const DEV_PORT = 3005;

// copied into the site as they are
const STATIC_PATHS = ["public", "recover_fs", "404.html", "privacy.html", "CNAME", "_config.yml", ".nojekyll"];

const get_index_html = () => {
    const {version} = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const values = {
        title: `OllieOS v${version}`,
        desc: "Ollie's Portfolio",
        version,
        build_year: new Date().getFullYear(),
    };

    return readFileSync(path.join(WEB_DIR, "src/index.html"), "utf8").replace(/{{(\w+)}}/g, (_match, name) => {
        if (!(name in values)) {
            throw new Error(`Unknown value {{${name}}} in src/index.html`);
        }

        return values[name];
    });
};

const build_site = async () => {
    const [main, worker, guest_kernel, programs] = await Promise.all([
        esbuild.build(get_main_options()),
        esbuild.build(get_worker_options()),
        esbuild.build(get_guest_kernel_options()),
        esbuild.build(get_programs_options(get_programs(DISTRO_DIR))),
    ]);

    const program_files = await add_program_headers(new Map(get_output_files(programs)));
    const files = new Map([...[main, worker, guest_kernel].flatMap(get_output_files), ...program_files]);
    files.set("public/bin/manifest.json", get_builtin_manifest(files));
    files.set("public/script/3rdpartylicenses.txt", get_licenses());
    files.set("index.html", get_index_html());

    rmSync(DIST_DIR, {recursive: true, force: true});
    for (const static_path of STATIC_PATHS) {
        cpSync(path.join(WEB_DIR, static_path), path.join(DIST_DIR, static_path), {recursive: true});
    }

    cpSync(path.join(ROOT, "LICENSE"), path.join(DIST_DIR, "LICENSE"));

    for (const [file_path, contents] of files) {
        const out_path = path.join(DIST_DIR, file_path);
        mkdirSync(path.dirname(out_path), {recursive: true});
        writeFileSync(out_path, contents);
    }

    console.log(`Built ${files.size} files into dist`);
};

const serve_dev_site = async () => {
    // the latest files of each build, by the build's name
    const built = new Map();
    const get_built_files = () => new Map([...built.values()].flatMap((files) => [...files]));

    // open pages, waiting to hear about changes (see src/dev_reload.ts)
    const pages = new Set();
    const tell_pages = (change) => {
        for (const page of pages) {
            page.write(`data: ${change}\n\n`);
        }
    };

    // the main build contains the programs too, but the page can replace those while it runs
    let last_checked = Date.now();
    const non_program_changed = ({inputs}) => {
        const changed = Object.keys(inputs)
            .filter((input) => !input.startsWith("packages/programs-"))
            .map((input) => path.resolve(ROOT, input.replace(/^raw:/, "")))
            .some((input) => existsSync(input) && statSync(input).mtimeMs > last_checked);

        last_checked = Date.now();
        return changed;
    };

    const watch = async (name, options, on_rebuilt, edit_files = (files) => files) => {
        const keep_files_plugin = {
            name: "keep_files",
            setup(build) {
                build.onEnd(async (result) => {
                    // keep serving the last version that built
                    if (result.errors.length > 0) {
                        return;
                    }

                    const files = await edit_files(new Map(get_output_files(result)));
                    for (const [file_path, contents] of files) {
                        if (file_path.endsWith(".js")) {
                            // programs are run from strings, so only a full url leads to their source map
                            const comment = `//# sourceMappingURL=http://localhost:${DEV_PORT}/${file_path}.map\n`;
                            files.set(file_path, Buffer.concat([contents, Buffer.from(comment)]));
                        }
                    }

                    const is_rebuild = built.has(name);
                    built.set(name, files);

                    if (is_rebuild) {
                        on_rebuilt(result);
                    }
                });
            },
        };

        const context = await esbuild.context({...options, logLevel: "warning", plugins: [...options.plugins, keep_files_plugin]});
        await context.watch();
    };

    await Promise.all([
        watch("main", get_main_options({dev: true}), ({metafile}) => {
            if (non_program_changed(metafile)) {
                tell_pages("page");
            }
        }),
        watch("worker", get_worker_options({dev: true}), () => tell_pages("page")),
        // the main build contains the kernel too, so that is what reloads the page for a change to it
        watch("guest_kernel", get_guest_kernel_options({dev: true}), () => undefined),
        watch("programs", get_programs_options(get_programs(DISTRO_DIR), {dev: true}), () => tell_pages("programs"), add_program_headers),
    ]);

    const get_file = async (file_path) => {
        if (file_path === "index.html") {
            return get_index_html();
        }

        const files = get_built_files();
        if (file_path === "public/bin/manifest.json") {
            return get_builtin_manifest(files);
        }

        if (files.has(file_path)) {
            return files.get(file_path);
        }

        return STATIC_PATHS.includes(file_path.split("/")[0]) ? await read_file_in(WEB_DIR, file_path) : null;
    };

    serve(DEV_PORT, get_file, (request, response) => {
        if (request.url !== "/dev_changes") {
            return false;
        }

        response.writeHead(200, {"content-type": "text/event-stream", "cache-control": "no-store"});
        response.flushHeaders();
        pages.add(response);
        request.on("close", () => pages.delete(response));
        return true;
    });

    console.log(`Live at http://localhost:${DEV_PORT}`);
};

if (process.argv.includes("--dev")) {
    await serve_dev_site();
} else {
    await build_site();
}
