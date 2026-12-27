import {readFileSync} from "fs";
import {join} from "path";
import {expect, type Page} from "@playwright/test";

/**
 * What the os boots with:
 * - fresh: nothing, like a new visitor
 * - localstorage: nothing, in a browser without OPFS
 * - a version: the disk that version left behind, from tests/disks
 */
export type Disk = "fresh" | "localstorage" | "v2.10.1" | "v3.0.0";

// e.g. "~$" or "/etc$", with nothing typed
const EMPTY_PROMPT = /^\S*\$$/;

/**
 * The real os running in a browser, used like a person would: by typing, and reading what is on the screen.
 */
export class OS {
    readonly page: Page;
    readonly #page_errors: string[] = [];

    private constructor(page: Page) {
        this.page = page;
        page.on("pageerror", (error) => this.#page_errors.push(error.message));
    }

    static async boot(page: Page, disk: Disk = "fresh", {intro = false} = {}): Promise<OS> {
        const os = new OS(page);

        // nothing but the site itself, so tests can't fail because something else is down
        await page.route((url) => url.hostname !== "127.0.0.1" && url.protocol.startsWith("http"), (route) => route.abort());

        if (!intro) {
            // the boot screen stays up for 3 seconds otherwise. this also runs in the frames programs are isolated in, which have no storage
            await page.addInitScript(() => {
                if (window === window.top) {
                    localStorage.setItem("nointro", "true");
                }
            });
        }

        if (disk === "localstorage") {
            await page.addInitScript(() => {
                delete (StorageManager.prototype as Partial<StorageManager>).getDirectory;
            });
        } else if (disk !== "fresh") {
            await OS.#load_disk(page, disk);
        }

        await page.goto("/");
        await os.wait_for_prompt();
        os.expect_no_errors();

        return os;
    }

    // written from another page of the site, so the os isn't running yet
    static async #load_disk(page: Page, name: string) {
        const disk = JSON.parse(readFileSync(join(__dirname, "disks", `${name}.json`), "utf8")) as Record<string, string | null>;

        await page.goto("/privacy.html");
        await page.evaluate(async (entries) => {
            for (const [path, content] of Object.entries(entries)) {
                const parts = path.split("/").filter((part) => part !== "");
                const file_name = content === null ? undefined : parts.pop();

                let dir = await navigator.storage.getDirectory();
                for (const part of parts) {
                    dir = await dir.getDirectoryHandle(part, {create: true});
                }

                if (file_name !== undefined && content !== null) {
                    const writable = await (await dir.getFileHandle(file_name, {create: true})).createWritable();
                    await writable.write(content);
                    await writable.close();
                }
            }
        }, disk);
    }

    /**
     * The lines on the main terminal, without trailing spaces or blank lines at the end.
     */
    async screen(): Promise<string[]> {
        const text = await this.page.locator("#terminal .xterm-rows").first().evaluate((rows) =>
            Array.from(rows.children, (row) => (row.textContent ?? "").replace(/\u00a0/g, " ").trimEnd()).join("\n"));

        return text.trimEnd().split("\n");
    }

    /**
     * The last line, which is the prompt and whatever is typed at it.
     */
    async prompt(): Promise<string> {
        return (await this.screen()).at(-1) ?? "";
    }

    async wait_for_prompt() {
        await expect.poll(() => this.prompt(), {message: "the shell should be waiting for a command", timeout: 30_000}).toMatch(EMPTY_PROMPT);
    }

    async type(text: string) {
        await this.page.keyboard.type(text, {delay: 5});
    }

    async press(...keys: string[]) {
        for (const key of keys) {
            await this.page.keyboard.press(key);
        }
    }

    /**
     * Runs a command and gives the lines it printed, without blank ones.
     */
    async run(command: string): Promise<string[]> {
        await this.start(command);
        await this.wait_for_prompt();
        return this.output_of(command);
    }

    /**
     * Runs a command without waiting for it to finish.
     */
    async start(command: string) {
        await this.type(command);
        await expect.poll(() => this.prompt()).toContain(command.trimEnd());
        await this.press("Enter");
    }

    /**
     * Runs a command that asks for permission, and answers it.
     */
    async run_and_answer(command: string, answer: "y" | "n"): Promise<string[]> {
        await this.start(command);
        await expect.poll(() => this.prompt(), {message: "permission should be asked for"}).toContain("(y/n)");
        await this.press(answer);
        await this.wait_for_prompt();
        return this.output_of(command);
    }

    /**
     * The lines the last run of a command printed, without blank ones. If it printed more than fits, only what is still on the screen.
     */
    async output_of(command: string): Promise<string[]> {
        const screen = await this.screen();
        const command_line = screen.findLastIndex((line) => line.endsWith(`$ ${command.trimEnd()}`));
        return screen.slice(command_line + 1, -1).filter((line) => line !== "");
    }

    /**
     * Fails if anything in the page threw without being caught.
     */
    expect_no_errors() {
        expect(this.#page_errors).toEqual([]);
    }
}
