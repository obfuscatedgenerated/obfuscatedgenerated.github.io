import {expect, test, type Page} from "@playwright/test";

import {OS} from "./os";
import {serve_packages} from "./packages";

const boot_with_endless_programs = async (page: Page) => {
    const os = await OS.boot(page);
    await serve_packages(page);
    await os.run_and_answer("pkg add endless", "y");
    await os.run("clear");
    return os;
};

const PROGRAMS = [
    ["waits", "waiting", "is waiting for something"],

    // never gives anything else a turn, so nothing inside the program can stop it
    ["spins", "spinning", "is stuck in a loop"],
] as const;

for (const [program, printed, state] of PROGRAMS) {
    test(`ctrl+c stops a program that ${state}`, async ({page}) => {
        const os = await boot_with_endless_programs(page);

        await os.start(program);
        await expect.poll(() => os.screen()).toContain(printed);
        await os.press("Control+c");
        await os.wait_for_prompt();

        expect(await os.output_of(program)).toEqual([printed, "^C"]);
        expect(await os.run("echo $?")).toEqual(["130"]);
        expect((await os.run("ps")).join("\n")).not.toContain(program);
    });
}

test("ps and kill find a program in the background", async ({page}) => {
    const os = await boot_with_endless_programs(page);

    await os.start("spins &");
    await expect.poll(async () => (await os.screen()).join("\n")).toContain("spinning");

    // it printed over the prompt, so get a new one
    await os.press("Enter");
    await os.wait_for_prompt();

    const running = (await os.run("ps")).find((line) => line.includes("spins"));
    expect(running, "ps should list the program").toBeDefined();
    const pid = running!.split(/\s+/)[0];

    expect((await os.run(`kill ${pid}`)).join("\n")).toMatch(new RegExp(`^\\[${pid}\\] \\+ Done\\s+spins$`));
    await os.run("clear");
    expect((await os.run("ps")).join("\n")).not.toContain("spins");
});
