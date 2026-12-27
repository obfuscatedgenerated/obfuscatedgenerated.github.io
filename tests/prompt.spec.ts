import {expect, test} from "@playwright/test";

import {OS} from "./os";

test("editing keys", async ({page}) => {
    const os = await OS.boot(page);

    // what to press after the line before, and what should then be at the prompt
    const steps: [keys: string[], line: string][] = [
        // the cursor must stay put at the ends of the line
        [["ArrowLeft", "ArrowLeft", "a", "b", "c", "ArrowRight", "d"], "abcd"],
        [["Home", "1", "End", "2"], "1abcd2"],
        [["Home", "Delete"], "abcd2"],
        [["End", "Backspace", "Space", "e", "f"], "abcd ef"],
        [["Control+ArrowLeft", "X"], "abcd Xef"],
        [["Control+a", "Control+ArrowRight", "Y"], "abcdY Xef"],
        [["Control+k"], "abcdY"],
        [["Space", "Z", "Control+Backspace", "Backspace"], "abcdY"],
        [["Control+u"], ""],
    ];

    for (const [keys, line] of steps) {
        await os.press(...keys);
        await expect.poll(() => os.prompt(), {message: `after ${keys.join(", ")}`}).toBe(`~$ ${line}`.trimEnd());
    }
});

test("ctrl+c abandons the line", async ({page}) => {
    const os = await OS.boot(page);

    await os.type("nonsense");
    await os.press("Control+c");
    await os.wait_for_prompt();
    expect((await os.screen()).some((line) => line.endsWith("nonsense^C"))).toBe(true);
    expect(await os.run("echo ok")).toEqual(["ok"]);
});

test("history is kept after a reload, except for lines starting with a space", async ({page}) => {
    let os = await OS.boot(page);
    await os.run("echo one");
    await os.run(" echo secret");
    await os.run("echo two");

    os = await OS.boot(page);
    await os.press("ArrowUp");
    await expect.poll(() => os.prompt()).toBe("~$ echo two");
    await os.press("ArrowUp");
    await expect.poll(() => os.prompt()).toBe("~$ echo one");
    await os.press("ArrowDown");
    await expect.poll(() => os.prompt()).toBe("~$ echo two");
});

test("tab completion", async ({page}) => {
    const os = await OS.boot(page);
    await os.run("mkdir -p docs/notes");
    await os.run("mkdir 'my stuff'");
    await os.run("touch docs/readme.txt");

    const completions = [
        ["mefe", "mefetch"],
        ["cat docs/r", "cat docs/readme.txt"],
        ["ls do", "ls docs/"],
        ["cd docs/", "cd docs/notes/"],
        ["ls my", "ls 'my stuff/"],
    ];

    for (const [typed, completed] of completions) {
        await os.type(typed);
        await os.press("Tab");
        await expect.poll(() => os.prompt(), {message: `completing ${typed}`}).toBe(`~$ ${completed}`);
        await os.press("Control+u");
        await expect.poll(() => os.prompt()).toBe("~$");
    }

    // several matches are listed on the second press
    await os.type("ls docs/");
    await os.press("Tab", "Tab");
    await expect.poll(async () => (await os.screen()).slice(-2)).toEqual(["notes/  readme.txt", "~$ ls docs/"]);
});

test("edit keeps every key, and saves", async ({page}) => {
    const os = await OS.boot(page);
    const text = "the quick brown fox jumps over the lazy dog";

    await os.type("edit fox.txt");
    await os.press("Enter");
    await expect.poll(async () => (await os.screen())[0]).toContain("Editing file: fox.txt");

    await os.type(text);
    await os.press("F1");
    await os.wait_for_prompt();

    expect(await os.run("cat fox.txt")).toEqual([text]);
    os.expect_no_errors();
});
