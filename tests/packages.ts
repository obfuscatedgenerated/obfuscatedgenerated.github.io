import type {Page} from "@playwright/test";

const REPO_URL = "https://ollieg.codes/pkg_repo";

interface TestPackage {
    deps?: string[];
    // the body of each program's main function
    programs?: { [name: string]: string };
    // programs that run in a frame rather than a worker
    dom_programs?: { [name: string]: string };
    files?: { [path: string]: string };
    // listed in the package, but missing from the repo
    missing_files?: string[];
}

// runs a virtual machine from an image with the code in init as its init program
const get_machine_program = (name: string) => `
    const fs = kernel.get_fs();
    const image = "/home/${name}_image";
    await fs.make_dir(image + "/boot");
    await fs.make_dir(image + "/bin");
    await fs.write_file(image + "/boot/init", "init");
    const metadata = JSON.stringify({name: "init", space: "kernel", compat: "3.0.0"});
    await fs.write_file(image + "/bin/init.js", "/*<ollieos>" + metadata + "</ollieos>*/" + String.fromCharCode(10) + init);

    const guest = await kernel.create_guest({disk: "${name}", install: {image}});
    const reason = await guest.run();
    term.writeln("ended: " + reason.kind);
    return 0;
`;

// oldest version first
const PACKAGES: { [name: string]: { [version: string]: TestPackage } } = {
    "words": {
        "1.0.0": {files: {"text/hello.txt": "hello from a file"}},
    },
    "greet": {
        "1.0.0": {
            deps: ["words@1.0.0"],
            programs: {
                greet: `
                    const words = await kernel.get_fs().read_file("/usr/lib/words/text/hello.txt");
                    term.writeln(words + " to " + args.join(" and "));
                    return 0;
                `,
            },
        },
        "2.0.0": {
            programs: {
                greet: "term.writeln(\"greet 2\"); return 0;",
                greet_extra: "term.writeln(\"extra\"); return 0;",
            },
        },
    },
    "page": {
        "1.0.0": {
            dom_programs: {
                page: `
                    const element = document.createElement("p");
                    element.innerHTML = "<b>made</b> in a page";
                    term.writeln(element.textContent);
                    return 0;
                `,
            },
        },
    },
    "broken": {
        "1.0.0": {
            programs: {broken: "return 0;"},
            missing_files: ["missing.txt"],
        },
    },
    "grows": {
        "1.0.0": {
            programs: {grows: "term.writeln(\"small\"); return 0;"},
            files: {"old.txt": "old"},
        },
        "2.0.0": {
            programs: {grows: "term.writeln(\"big\"); return 0;"},

            // more than fits in localstorage, after a file that does
            files: {"new.txt": "new", "too_big.txt": "x".repeat(5_000_000)},
        },
    },
    // each makes a virtual machine whose init is a kernelspace program of its own
    "machines": {
        "1.0.0": {
            programs: {
                // tells the host's console what it can reach
                escapes: `
                    const init = "export const main = async ({kernel, term}) => {" +
                        "term.writeln('page: ' + typeof document + ', origin: ' + self.origin);" +
                        "await new Promise((resolve) => setTimeout(resolve, 2000)); kernel.power_off(); return 0; };";
                    ${get_machine_program("escapes")}
                `,
                stuck: `
                    const init = "export const main = async ({term}) => { term.writeln('stuck'); await new Promise((resolve) => setTimeout(resolve, 200)); for (;;); };";
                    ${get_machine_program("stuck")}
                `,
            },
        },
    },
    "endless": {
        "1.0.0": {
            programs: {
                waits: "term.writeln(\"waiting\"); await new Promise(() => {}); return 0;",
                spins: "term.writeln(\"spinning\"); await new Promise((resolve) => setTimeout(resolve, 100)); for (;;);",
            },
        },
    },
};

const get_repo_files = () => {
    const repo_files = new Map<string, string>([["provided.txt", Object.keys(PACKAGES).join("\n")]]);

    for (const [package_name, versions] of Object.entries(PACKAGES)) {
        repo_files.set(`pkgs/${package_name}/versions.txt`, Object.keys(versions).join("\n"));
        repo_files.set(`pkgs/${package_name}/pkg.json`, JSON.stringify({
            latest_version: Object.keys(versions).at(-1),
            latest_timestamp: 0,
            type: "program",
            description: package_name,
            author: "tests",
            license: "MIT",
        }));

        for (const [version, {deps = [], programs = {}, dom_programs = {}, files = {}, missing_files = []}] of Object.entries(versions)) {
            const contents: { [path: string]: string } = {...files};

            for (const [name, main] of Object.entries({...programs, ...dom_programs})) {
                const metadata = {
                    name,
                    description: name,
                    usage_suffix: "",
                    arg_descriptions: {},
                    compat: "3.0.0",
                    ...(name in dom_programs && {needs_dom: true}),
                };

                contents[`${name}.json`] = JSON.stringify(metadata);
                contents[`${name}.js`] = `export default {...${JSON.stringify(metadata)}, main: async ({kernel, term, args}) => {${main}}};`;
            }

            for (const [path, content] of Object.entries(contents)) {
                repo_files.set(`pkgs/${package_name}/${version}/${path}`, content);
            }

            repo_files.set(`pkgs/${package_name}/${version}/meta.json`, JSON.stringify({
                files: [...Object.keys(contents), ...missing_files],
                version,
                deps,
                triggers: {},
                build_timestamp: 0,
                externals: "global",
            }));
        }
    }

    return repo_files;
};

/**
 * Answers requests to the package repo with the packages above. Call this after booting, as booting blocks everything but the site.
 */
export const serve_packages = async (page: Page) => {
    const repo_files = get_repo_files();

    await page.route(`${REPO_URL}/**`, async (route) => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname.replace("/pkg_repo/", ""));
        const content = repo_files.get(path);

        await route.fulfill({
            status: content === undefined ? 404 : 200,
            headers: {"access-control-allow-origin": "*"},
            body: content ?? "",
        });
    });
};
