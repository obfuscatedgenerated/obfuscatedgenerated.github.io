import {expect, test} from "@playwright/test";

import {COMMANDS} from "./commands";
import {OS, type Disk} from "./os";

const DISKS: Disk[] = ["fresh", "localstorage", "v2.10.1", "v3.0.0"];

for (const disk of DISKS) {
    test.describe(`${disk} disk`, () => {
        test("boots, and boots again", async ({page}) => {
            // with the boot screen, as a real visitor gets
            await OS.boot(page, disk, {intro: true});

            // the first boot leaves files behind that the second has to cope with. an old disk isn't loaded again, as that would undo them
            const os = await OS.boot(page, disk === "localstorage" ? disk : "fresh");
            expect(await os.run("echo ok")).toEqual(["ok"]);
        });

        test("runs commands", async ({page}) => {
            const os = await OS.boot(page, disk);

            for (const [name, steps] of Object.entries(COMMANDS)) {
                await test.step(name, async () => {
                    // so long output can't scroll a command out of view
                    await os.press("Control+c");
                    await os.run("clear");

                    for (const [command, output] of steps) {
                        expect(await os.run(command), command).toEqual(output);
                    }
                });
            }

            os.expect_no_errors();
        });
    });
}

test("boots when the disk is full", async ({page}) => {
    await page.goto("/privacy.html");
    await page.evaluate(() => {
        // chromium allows 5MB of characters for the whole site. this leaves enough for the files the os can't start without, but not for its builtins
        const limit = 5 * 1024 * 1024;
        localStorage.setItem("filler", "x".repeat(limit - 200_000));
    });

    const os = await OS.boot(page, "localstorage");
    expect(await os.run("echo ok")).toEqual(["ok"]);
});

for (const disk of ["v2.10.1", "v3.0.0"] as const) {
    test(`${disk} disk keeps the user's files`, async ({page}) => {
        const os = await OS.boot(page, disk);
        expect(await os.run("ls notes")).toEqual(["todo.txt"]);
    });
}
