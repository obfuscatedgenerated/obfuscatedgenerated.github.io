import {readFileSync} from "fs";
import {expect, test} from "@playwright/test";

import {OS} from "./os";

// every byte, so anything that treats a file as text will change it
const EVERY_BYTE = Buffer.from(Array.from({length: 256}, (_, byte) => byte));

for (const disk of ["fresh", "localstorage"] as const) {
    test(`upload and download give the same bytes back (${disk} disk)`, async ({page}) => {
        const os = await OS.boot(page, disk);

        const chooser = page.waitForEvent("filechooser");
        await os.type("upload");
        await os.press("Enter");
        await (await chooser).setFiles([
            {name: "bytes.bin", mimeType: "application/octet-stream", buffer: EVERY_BYTE},
            {name: "lines.txt", mimeType: "text/plain", buffer: Buffer.from("one\ntwo\n")},

            // big enough to overflow the stack if it is ever passed as arguments
            {name: "big.bin", mimeType: "application/octet-stream", buffer: Buffer.alloc(1_000_000, 7)},
        ]);
        await os.wait_for_prompt();

        expect((await os.screen()).filter((line) => line.startsWith("Uploaded"))).toEqual([
            "Uploaded /home/bytes.bin",
            "Uploaded /home/lines.txt",
            "Uploaded /home/big.bin",
        ]);

        expect(await os.run("cat lines.txt")).toEqual(["one", "two"]);

        const download = page.waitForEvent("download");
        await os.run("download bytes.bin");
        expect(readFileSync(await (await download).path())).toEqual(EVERY_BYTE);

        os.expect_no_errors();
    });
}

test("dropping files types their paths", async ({page}) => {
    const os = await OS.boot(page);
    await os.type("cat ");

    const dropped = await page.evaluateHandle(() => {
        const transfer = new DataTransfer();
        transfer.items.add(new File(["hello"], "my file.txt"));
        transfer.items.add(new File(["again"], "b.txt"));
        return transfer;
    });
    await page.locator("#terminal .xterm").dispatchEvent("dragover", {dataTransfer: dropped});
    await page.locator("#terminal .xterm").dispatchEvent("drop", {dataTransfer: dropped});

    await expect.poll(() => os.prompt()).toBe("~$ cat '/tmp/drop/my file.txt' /tmp/drop/b.txt");
    await os.press("Control+u");
    expect(await os.run("cat '/tmp/drop/my file.txt'")).toEqual(["hello"]);
});
