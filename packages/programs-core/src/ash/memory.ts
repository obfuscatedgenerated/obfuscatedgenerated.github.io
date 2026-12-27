import type {AbstractShellMemory} from "../../../../src/abstract_shell";
import {AbstractFileSystem, UserspaceFileSystem} from "../../../../src/kernel/filesystem";
import {Remote} from "../../../../src/kernel/rpc";

const HISTORY_FILE = "~/.ash_history";
const HISTORY_MAX_ENTRIES = 1000;

export class AshMemory implements AbstractShellMemory {
    #history: string[] = [];

    current_history_index = 0;

    readonly #vars: Map<string, string> = new Map();
    readonly #aliases: Map<string, string> = new Map();

    #fs: Remote<UserspaceFileSystem>;

    async load_history() {
        const history_file = this.#fs.absolute(HISTORY_FILE);
        if (await this.#fs.exists(history_file)) {
            const history_content = await this.#fs.read_file(history_file) as string;
            if (history_content) {
                this.#history = history_content.split("\n").filter(line => line.trim() !== "");
            }
        }
    }

    async save_history() {
        const history_file = this.#fs.absolute(HISTORY_FILE);
        const history_content = this.#history.slice(-HISTORY_MAX_ENTRIES).join("\n");
        await this.#fs.write_file(history_file, history_content);
    }

    async save_history_entry(entry: string) {
        const history_file = this.#fs.absolute(HISTORY_FILE);

        // get what's in the file now, including anything another terminal added
        let lines: string[] = [];
        if (await this.#fs.exists(history_file)) {
            const content = await this.#fs.read_file(history_file) as string;
            lines = content.split("\n").filter(line => line.trim() !== "");
        }

        // add the new command and save it back
        lines.push(entry);
        await this.#fs.write_file(history_file, lines.slice(-HISTORY_MAX_ENTRIES).join("\n"));
    }

    constructor(fs: Remote<UserspaceFileSystem>) {
        this.#fs = fs;
    }

    clear_history(): void {
        this.#history = [];
        this.current_history_index = 0;

        this.save_history().catch(err => {
            console.error("Failed to save shell history:", err);
        });
    }

    add_history_entry(entry: string): void {
        this.current_history_index = 0;
        if (entry.startsWith(" ") || entry === this.#history[this.#history.length - 1]) {
            return;
        }

        this.#history.push(entry);

        this.save_history_entry(entry).catch(err => {
            console.error("Failed to save shell history:", err);
        });
    }

    get_previous_history_entry(): string | undefined {
        if (this.#history.length === 0 || this.current_history_index >= this.#history.length) {
            return undefined;
        }

        const entry = this.#history[this.#history.length - 1 - this.current_history_index];
        this.current_history_index += 1;
        return entry;
    }

    get_next_history_entry(): string | undefined {
        if (this.#history.length === 0 || this.current_history_index <= 0) {
            return undefined;
        }

        this.current_history_index -= 1;
        if (this.current_history_index === 0) {
            return "";
        }

        return this.#history[this.#history.length - this.current_history_index];
    }

    list_variables(): Map<string, string> {
        return this.#vars;
    }

    get_variable(name: string): string | undefined {
        return this.#vars.get(name);
    }

    set_variable(name: string, value: string): void {
        this.#vars.set(name, value);
    }

    unset_variable(name: string): boolean {
        return this.#vars.delete(name);
    }

    list_aliases(): Map<string, string> {
        return this.#aliases;
    }

    get_alias(name: string): string | undefined {
        return this.#aliases.get(name);
    }

    set_alias(name: string, value: string): void {
        this.#aliases.set(name, value);
    }

    unset_alias(name: string): boolean {
        return this.#aliases.delete(name);
    }
}
