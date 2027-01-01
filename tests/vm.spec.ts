import {expect, test} from "@playwright/test";

import {OS} from "./os";
import {serve_packages} from "./packages";

const expect_on_screen = (os: OS, text: string) =>
    expect.poll(async () => (await os.screen()).join("\n"), {timeout: 30_000}).toContain(text);

test("runs, reboots and powers off a virtual machine", async ({page}) => {
    const os = await OS.boot(page);

    await os.start("vm run test");
    await expect_on_screen(os, "(virtual)");
    await os.wait_for_prompt();
    await os.run("mkdir /home/inside");

    // its disk is kept between boots
    await os.start("shutdown -r");
    await expect.poll(async () => (await os.screen()).join("\n"), {timeout: 30_000}).not.toContain("mkdir");
    await os.wait_for_prompt();
    expect((await os.run("ls /home")).join(" ")).toContain("inside");

    await os.start("shutdown");
    await expect_on_screen(os, "Virtual machine powered off.");
    await os.wait_for_prompt();

    // and the host's own disk is untouched
    expect((await os.run("ls /home")).join(" ")).not.toContain("inside");
    os.expect_no_errors();
});

test("keeps kernelspace programs in a virtual machine away from the host", async ({page}) => {
    const os = await OS.boot(page);
    await serve_packages(page);
    await os.run_and_answer("pkg add machines", "y");

    await os.start("escapes");
    await expect_on_screen(os, "page: undefined, origin: null");
    await expect_on_screen(os, "ended: power_off");
    os.expect_no_errors();
});

test("forces off a virtual machine that is stuck", async ({page}) => {
    const os = await OS.boot(page);
    await serve_packages(page);
    await os.run_and_answer("pkg add machines", "y");

    await os.start("stuck");
    await expect_on_screen(os, "stuck");
    await page.waitForTimeout(500);

    await os.press("Control+]");
    await expect_on_screen(os, "ended: power_off");
    await os.wait_for_prompt();
    expect(await os.run("pwd")).toEqual(["/home"]);
});
