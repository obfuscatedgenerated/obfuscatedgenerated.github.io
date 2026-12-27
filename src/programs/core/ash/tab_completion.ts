import type {UserspaceKernel} from "../../../kernel";
import type {UserspaceFileSystem} from "../../../kernel/filesystem";
import type {ReadLineBuffer, UserspaceTerminal} from "../../../kernel/term_ctl";
import type {Remote} from "../../../kernel/rpc";
import type {CompletionData} from "../../../types";
import type {AshShell} from "./core";

import {ANSI, NEWLINE} from "../../../lib/ansi";
import {type LineParseResultCommand, parse_line} from "./parser";

const {PREFABS, STYLE} = ANSI;

/**
 * The argument (or command) being completed, up to the cursor.
 */
interface Word {
    // as typed, including any quotes
    raw: string;

    // without its surrounding quotes
    text: string;

    // the quote it starts with, or empty
    quote: string;

    // 0 is the command
    index: number;

    // where raw starts in the line
    start: number;

    parsed: LineParseResultCommand;
}

const find_word = (line: string, cursor: number): Word | null => {
    const typed = line.slice(0, cursor).trimStart();
    if (typed.length === 0) {
        return null;
    }

    // the parser needs quotes in pairs, so close an open one while parsing
    const quotes = typed.match(/["']/g) ?? [];
    const added_quote = quotes.length % 2 === 1 ? quotes[quotes.length - 1] : "";

    const parsed = parse_line(typed + added_quote);
    if (!parsed || parsed.type !== "command") {
        return null;
    }

    const index = parsed.raw_parts.length - 1;

    let raw = parsed.raw_parts[index];
    if (added_quote) {
        raw = raw.slice(0, -1);
        parsed.raw_parts[index] = raw;
    }

    const quote = raw.startsWith("\"") || raw.startsWith("'") ? raw[0] : "";

    let text = raw.slice(quote.length);
    if (quote && text.endsWith(quote)) {
        text = text.slice(0, -1);
    }

    return {raw, text, quote, index, start: cursor - raw.length, parsed};
};

// directories end in a slash, which is how the shell tells them from files
const complete_path = async (partial: string, fs: Remote<UserspaceFileSystem>, dirs_only = false): Promise<string[]> => {
    const split_at = partial.lastIndexOf("/") + 1;
    const typed_dir = partial.slice(0, split_at);
    const prefix = partial.slice(split_at);

    // absolute("") is the root, not the current directory
    const dir = typed_dir === "" ? fs.get_cwd() : fs.absolute(typed_dir);

    let names: string[];
    try {
        names = await fs.list_dir(dir);
    } catch {
        // missing, protected, or not a directory
        return [];
    }

    const show_hidden = prefix.startsWith(".");
    const matches = names.filter((name) => name.startsWith(prefix) && (show_hidden || !name.startsWith(".")));

    const are_dirs = await Promise.all(matches.map((name) => fs.dir_exists(fs.join(dir, name))));

    return matches
        .map((name, match_index) => typed_dir + name + (are_dirs[match_index] ? "/" : ""))
        .filter((path) => !dirs_only || path.endsWith("/"));
};

const find_common_prefix = (options: string[]): string => {
    let common = options[0];

    for (const option of options) {
        while (!option.startsWith(common)) {
            common = common.slice(0, -1);
        }
    }

    return common;
};

const format_options = (options: string[], max_width: number): string => {
    const lines: string[] = [];
    let line = "";
    let line_width = 0;

    for (const option of options) {
        if (line_width > 0 && line_width + option.length > max_width) {
            lines.push(line);
            line = "";
            line_width = 0;
        }

        line += `${option.endsWith("/") ? PREFABS.dir_name : ""}${option}${STYLE.reset_all}  `;
        line_width += option.length + 2;
    }

    lines.push(line);
    return lines.join(NEWLINE);
};

export class TabCompleter {
    readonly #kernel: Remote<UserspaceKernel>;
    readonly #shell: AshShell;

    // where the last tab left the line, so pressing it again without typing can be noticed
    #last_line = "";
    #last_cursor = -1;

    constructor(kernel: Remote<UserspaceKernel>, shell: AshShell) {
        this.#kernel = kernel;
        this.#shell = shell;
    }

    async complete(term: Remote<UserspaceTerminal>, buffer: ReadLineBuffer): Promise<void> {
        const word = find_word(buffer.current_line, buffer.current_index);
        if (!word) {
            return;
        }

        const options = (await this.#get_options(word, term)).filter((option) => option.startsWith(word.text));
        if (options.length === 0) {
            return;
        }

        const common = find_common_prefix(options);

        if (options.length === 1) {
            this.#replace_word(term, buffer, word, options[0], true);
        } else if (common.length > word.text.length) {
            this.#replace_word(term, buffer, word, common, false);
        } else if (buffer.current_line === this.#last_line && buffer.current_index === this.#last_cursor) {
            // the directory is already on the line, so only list what comes after it
            const typed_dir_length = word.text.lastIndexOf("/") + 1;
            await this.#list_options(term, buffer, options.map((option) => option.slice(typed_dir_length)));
        }

        this.#last_line = buffer.current_line;
        this.#last_cursor = buffer.current_index;
    }

    async #get_options(word: Word, term: Remote<UserspaceTerminal>): Promise<string[]> {
        const fs = this.#kernel.get_fs();

        if (word.index === 0) {
            // a command with a slash is a program run by path
            if (word.text.includes("/")) {
                return complete_path(word.text, fs);
            }

            return (await this.#kernel.list_programs()).map(({name}) => name);
        }

        const {command, args, unsubbed_args, raw_parts} = word.parsed;

        const program_options = await this.#kernel.complete(command, {
            term,
            kernel: this.#kernel,
            shell: this.#shell,
            args,
            unsubbed_args,
            raw_parts,
            current_partial: word.text,
            arg_index: word.index - 1,
        });

        // null means the program leaves it to the shell, while an empty list means there is nothing to complete
        return program_options ?? complete_path(word.text, fs);
    }

    #replace_word(term: Remote<UserspaceTerminal>, buffer: ReadLineBuffer, word: Word, new_text: string, finished: boolean) {
        const line = buffer.current_line;
        const rest = line.slice(buffer.current_index);

        const quote = word.quote || (/[ $]/.test(new_text) ? "'" : "");
        let replacement = quote + new_text;

        // a directory is left open, so the next tab can go into it
        if (finished && !new_text.endsWith("/")) {
            replacement += quote + (rest.startsWith(" ") ? "" : " ");
        }

        // go back to the start of the word, write over it and the rest of the line, then return to the end of the word
        term.write("\b".repeat(word.raw.length) + replacement + rest + "\b".repeat(rest.length));

        buffer.set_current_line(line.slice(0, word.start) + replacement + rest);
        buffer.set_current_index(word.start + replacement.length);
    }

    async #list_options(term: Remote<UserspaceTerminal>, buffer: ReadLineBuffer, options: string[]) {
        const line = buffer.current_line;

        term.write(NEWLINE + format_options(options, term.cols) + NEWLINE);
        await this.#shell.insert_prompt(false);
        term.write(line + "\b".repeat(line.length - buffer.current_index));
    }
}

/**
 * Completes files and directories, as the shell does when a completion returns null. Useful for offering paths alongside other options.
 */
export const helper_completion_paths = (data: CompletionData): Promise<string[]> =>
    complete_path(data.current_partial, data.kernel.get_fs());

/**
 * Completes directories only.
 */
export const helper_completion_directories = (data: CompletionData): Promise<string[]> =>
    complete_path(data.current_partial, data.kernel.get_fs(), true);

export const helper_completion_options = (options: string[]) => {
    return async function* (data: CompletionData): AsyncGenerator<string> {
        const {current_partial} = data;
        for (const option of options) {
            if (option.startsWith(current_partial)) {
                yield option;
            }
        }
    };
}

export const helper_completion_options_ordered = (options: string[][]) => {
    return async function* (data: CompletionData): AsyncGenerator<string> {
        const {current_partial, raw_parts} = data;
        const index = raw_parts.length - 1;
        const options_at_index = options[index] || [];
        for (const option of options_at_index) {
            if (option.startsWith(current_partial)) {
                yield option;
            }
        }
    };
}

// TODO: make these helpers available to 3rd party programs
