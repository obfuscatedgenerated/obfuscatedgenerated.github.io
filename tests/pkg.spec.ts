import {expect, test} from "@playwright/test";

import {OS} from "./os";
import {serve_packages} from "./packages";

for (const disk of ["fresh", "localstorage"] as const) {
    test(`installs, runs and removes a package (${disk} disk)`, async ({page}) => {
        let os = await OS.boot(page, disk);
        await serve_packages(page);

        // greet reads a file from words, which it depends on
        const added = await os.run_and_answer("pkg add greet@1.0.0", "y");
        expect(added).toContain("Package greet@1.0.0 installed.");
        expect(await os.run("greet ollie bob")).toEqual(["hello from a file to ollie and bob"]);
        expect(await os.run("pkg list")).toEqual(["words@1.0.0", "greet@1.0.0"]);

        // still there after a reload
        os = await OS.boot(page, disk);
        expect(await os.run("greet again")).toEqual(["hello from a file to again"]);

        expect(await os.run("pkg remove words")).toContain("Error removing package 'words': Package words has dependents and cannot be removed.");

        await os.run_and_answer("pkg remove greet", "y");
        expect(await os.run("greet")).toEqual(["Command not found: greet"]);
        expect(await os.run("pkg list")).toEqual(["words@1.0.0"]);
        expect(await os.run("ls /usr/bin")).toEqual([]);

        os.expect_no_errors();
    });
}

test("replaces an old version", async ({page}) => {
    const os = await OS.boot(page);
    await serve_packages(page);
    await os.run_and_answer("pkg add greet@1.0.0", "y");
    await os.run("clear");

    const upgraded = await os.run_and_answer("pkg add greet", "y");
    expect(upgraded).toContain("Uninstalling old greet@1.0.0...");
    expect(await os.run("greet")).toEqual(["greet 2"]);
    expect(await os.run("greet_extra")).toEqual(["extra"]);
    expect(await os.run("pkg list")).toEqual(["words@1.0.0", "greet@2.0.0"]);
});

test("changes nothing when permission is denied, or a download fails", async ({page}) => {
    const os = await OS.boot(page);
    await serve_packages(page);

    const denied = await os.run_and_answer("pkg add greet", "n");
    expect(denied).toContain("Permission to change installed packages was denied. No packages were changed.");
    expect(await os.run("greet")).toEqual(["Command not found: greet"]);

    // one of its files is missing from the repo
    expect(await os.run("pkg add broken")).toContain("Failed to install 1 package(s).");
    expect(await os.run("broken")).toEqual(["Command not found: broken"]);

    expect(await os.run("pkg add nothing")).toContain("Package 'nothing' not found.");
    expect(await os.run("pkg list")).toEqual([]);
});

test("puts the old version back when the new one doesn't fit", async ({page}) => {
    const os = await OS.boot(page, "localstorage");
    await serve_packages(page);
    await os.run_and_answer("pkg add grows@1.0.0", "y");
    const installed_files = await os.run("ls /usr/lib/grows");

    const upgraded = await os.run_and_answer("pkg add grows", "y");
    expect(upgraded.join("")).toContain("No packages were changed.");
    expect(await os.run("grows")).toEqual(["small"]);
    expect(await os.run("ls /usr/lib/grows")).toEqual(installed_files);
    expect(await os.run("pkg list")).toEqual(["grows@1.0.0"]);
});

// these run in a frame, where other programs run in a worker
test("runs a program that needs the dom", async ({page}) => {
    const os = await OS.boot(page);
    await serve_packages(page);
    await os.run_and_answer("pkg add page", "y");
    expect(await os.run("page")).toEqual(["made in a page"]);
});
