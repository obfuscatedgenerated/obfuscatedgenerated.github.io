import {AbstractShell} from "@ollieos/kernel/abstract_shell";
import type {UserspaceKernel, UserspaceSpawnResult} from "@ollieos/kernel";
import {UserspaceProcessContext} from "@ollieos/kernel/processes";

import {type UserspaceTerminal} from "@ollieos/kernel/term_ctl";
import {ANSI} from "@ollieos/lib/ansi";
import {show_help, split_args} from "@ollieos/lib/args";

import {AshMemory} from "./memory";
import {ConditionState, parse_line, validate_script} from "./parser";
import type {Remote} from "@ollieos/kernel/rpc";

const {PREFABS, FG, STYLE} = ANSI;

export class AshShell extends AbstractShell {
    readonly #kernel: Remote<UserspaceKernel>;
    readonly #term: Remote<UserspaceTerminal>;
    readonly #process: Remote<UserspaceProcessContext>;

    readonly #memory: AshMemory;

    #prompt_suffix = "$ ";

    constructor(term: Remote<UserspaceTerminal>, kernel: Remote<UserspaceKernel>, process: Remote<UserspaceProcessContext>) {
        super();

        this.#term = term;
        this.#kernel = kernel;
        this.#process = process;

        this.#memory = new AshMemory(kernel.get_fs());
    }

    get name(): string {
        return "ash";
    }

    get memory(): AshMemory {
        return this.#memory;
    }

    async #builtin_cd(args: string[]): Promise<number> {
        const {flags, positionals, error} = split_args(args, {help: ["-h", "--help"]});

        if (flags.help) {
            return await show_help({kernel: this.#kernel, process: this.#process}, "cd");
        }

        if (error !== null) {
            this.#term.writeln(`${PREFABS.error}${error}${STYLE.reset_all}`);
            return 1;
        }

        // get filesystem
        const fs = this.#kernel.get_fs();

        // if no arguments, go to home directory
        if (positionals.length === 0) {
            this.#process.cwd = fs.get_home();
            return 0;
        }

        // if more than one argument, print error
        if (positionals.length > 1) {
            this.#term.writeln(`${PREFABS.error}Too many arguments${STYLE.reset_all}`);
            return 1;
        }

        // check if path is a directory and exists
        const path = positionals[0];
        const absolute_path = fs.absolute(path);

        if (!(await fs.dir_exists(absolute_path))) {
            this.#term.writeln(`${PREFABS.error}No such directory: ${path}${STYLE.reset_all}`);
            return 1;
        }

        // change directory
        this.#process.cwd = absolute_path;
        return 0;
    }

    #builtins: { [key: string]: (args: string[]) => Promise<number> } = {
        "cd": this.#builtin_cd.bind(this),
    }

    // returns success flag (or error if critical)
    execute = async (line: string, edit_doc_title = true, program_final_completion_callback?: (exit_code?: number) => void): Promise<boolean> => {
        const kernel = this.#kernel;
        const term = this.#term;
        const memory = this.#memory;

        // TODO: semicolon to run multiple commands regardless of success
        // TODO: double ampersand to run multiple commands only if previous succeeded
        // TODO: double pipe to run multiple commands only if previous failed
        // TODO: single pipe to pipe output of previous command to next command
        // TODO: allow certain control characters to be escaped e.g. $
        // TODO: support sh files

        if (line.length === 0) {
            // if the line is empty, just move to the next line (additional check if called from external source)
            return true;
        }

        const parsed_line = parse_line(line, memory);

        if (parsed_line === null) {
            // if the line is a comment or empty, do nothing
            return true;
        }

        // handle variable assignment
        if (parsed_line.type === "var") {
            memory.set_variable(parsed_line.var_name, parsed_line.var_value);
            return true;
        }

        // otherwise, it's a command. destructure it
        const { command } = parsed_line;

        // check if the command exists
        const program_search = await kernel.find_program(command);
        if (!program_search) {
            term.writeln(`${PREFABS.error}Command not found: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}`);
            return false;
        }

        // push the current title onto the terminal's title stack, then set it to the command
        if (edit_doc_title) {
            term.write(`\x1b[22;2t\x1b]2;${command}\x07`);
        }

        // prioritise builtins
        if (command in this.#builtins) {
            try {
                const exit_code = await this.#builtins[command](parsed_line.args);
                memory.set_variable("?", exit_code.toString());

                if (program_final_completion_callback) {
                    try {
                        program_final_completion_callback(exit_code);
                    } catch (e) {
                        console.error("Error in program final completion callback for builtin command:", e);
                    }
                }

                if (edit_doc_title) {
                    // pop back to the previous title
                    term.write("\x1b[23;2t");
                }

                return true;
            } catch (e) {
                if (edit_doc_title) {
                    // pop back to the previous title
                    term.write("\x1b[23;2t");
                }

                term.writeln(`${PREFABS.error}An error occurred while executing the builtin command: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}`);
                console.error(e);

                return false;
            }
        }

        // spawn the process
        let spawn_result: Remote<UserspaceSpawnResult>;
        try {
            spawn_result = await kernel.spawn(parsed_line, undefined, this);
        } catch (e) {
            if (edit_doc_title) {
                // pop back to the previous title
                term.write("\x1b[23;2t");
            }

            term.writeln(`${PREFABS.error}Failed to execute command: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}.`);
            term.writeln(`${FG.red + STYLE.italic}${(e as Error).message}${STYLE.reset_all}`);

            console.error(e);

            return false;
        }

        const { process, completion } = spawn_result;

        const on_execute_completion = (exit_code?: number) => {
            if (exit_code === undefined) {
                exit_code = -2;
                console.warn(`Program ${command} did not return an exit code. Defaulting to -2.`)
            }

            memory.current_history_index = 0;

            if (edit_doc_title) {
                // pop back to the previous title
                term.write("\x1b[23;2t");
            }

            if (process.is_detached) {
                process.add_exit_listener((code) => {
                    if (program_final_completion_callback) {
                        try {
                            program_final_completion_callback(code);
                        } catch (e) {
                            console.error("Error in program final completion callback for detached process:", e);
                        }
                    }

                    if (process.detaches_silently) {
                        return;
                    }

                    const status = code === 0 ? "Done" : `Exit ${code}`;
                    const color = code === 0 ? FG.green : FG.red;

                    // TODO: erase existing prompt and line
                    term.writeln("");
                    term.writeln(`${FG.gray}[${process.pid}] + ${color}${status}${FG.gray} \t ${command}${STYLE.reset_all}`);

                    // reinsert the prompt and current line
                    // TODO: respect running programs, maybe need a notification queue
                    this.insert_prompt(false);
                });

                // don't kill the process
                return;
            }

            process.kill(exit_code);

            if (program_final_completion_callback) {
                try {
                    program_final_completion_callback(exit_code);
                } catch (e) {
                    console.error("Error in program final completion callback:", e);
                }
            }

            if (process.is_background) {
                term.writeln(`\n${FG.gray}[${process.pid}] + Done \t ${command}${STYLE.reset_all}`);
            }
        }

        // now handle awaiting program completion
        try {
            if (process.is_detached) {
                if (!process.detaches_silently) {
                    term.writeln(`${FG.gray}[${process.pid}] process detached${STYLE.reset_all}`);
                }

                completion.then((exit_code) => {
                    on_execute_completion(exit_code);
                }).catch((e) => {
                    term.writeln(`${PREFABS.error}An unhandled error occurred in detached process [${process.pid}]: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}`);
                    console.error(e);
                    on_execute_completion(-1);
                });
            } else if (process.is_foreground) {
                // ctrl+c interrupts the foreground process, like a tty sending SIGINT
                const pop_interrupt = await this.#term.push_interrupt_handler(() => {
                    this.#term.writeln("^C");
                    process.kill(130);
                });

                let exit_code: number;
                try {
                    exit_code = await completion;
                } finally {
                    pop_interrupt();
                }

                on_execute_completion(exit_code);

                // set the exit code variable
                memory.set_variable("?", exit_code.toString());
            } else {
                this.#term.writeln(`${FG.gray}[${process.pid}] ${STYLE.italic}running in background${STYLE.reset_all}`);

                completion.then((exit_code) => {
                    on_execute_completion(exit_code);
                }).catch((e) => {
                    this.#term.writeln(`${PREFABS.error}An unhandled error occurred in background process [${process.pid}]: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}`);
                    console.error(e);

                    on_execute_completion(-1);
                });
            }
        } catch (e) {
            term.writeln(`${PREFABS.error}An unhandled error occurred while running the command: ${FG.white + STYLE.italic}${command}${STYLE.reset_all}`);
            console.error(e);

            on_execute_completion(-1);
            return false;
        }

        return true;
    }

    async #succeeds(words: string[]): Promise<boolean> {
        let exit_code: number | undefined;
        await this.execute(words.join(" "), false, (code) => {
            exit_code = code;
        });

        return exit_code === 0;
    }

    async run_script(path: string) {
        const fs = this.#kernel.get_fs();

        if (!await fs.exists(path)) {
            return;
        }

        const content = await fs.read_file(path) as string;
        const validation = validate_script(content);

        if (!validation.valid) {
            this.#term.writeln(`${PREFABS.error}Script validation failed: ${FG.white + STYLE.italic}${validation.message}${STYLE.reset_all}`);
            return;
        }

        const cond = new ConditionState();

        // iter through the lines of the file and execute them
        for (const line of content.split(/\r?\n/)) {
            const trimmed_line = line.trim();

            if (trimmed_line.length === 0 || trimmed_line.startsWith("#")) {
                // skip empty lines and comments
                continue;
            }

            const words = trimmed_line.split(/ +(?=(?:(?:[^"']*["'][^"']*["'])*[^"']*$))/);

            switch (words[0]) {
                case "if":
                    // check if the condition succeeds
                    await cond.on_if(() => this.#succeeds(words.slice(1)));
                    break;
                case "else":
                    if (words[1] === "if") {
                        await cond.on_else_if(() => this.#succeeds(words.slice(2)));
                    } else {
                        cond.on_else();
                    }
                    break;
                case "end":
                    cond.on_end();
                    break;
                default:
                    if (!cond.skipping) {
                        // TODO: catch errors
                        await this.execute(trimmed_line);
                    }
            }
        }
    }

    get_prompt_suffix(): string {
        return this.#prompt_suffix;
    }

    set_prompt_suffix(suffix: string): void {
        this.#prompt_suffix = suffix;
    }

    get_prompt_string(): string {
        const fs = this.#kernel.get_fs();

        let path = fs.get_cwd();

        const home = fs.get_home();
        if (path === home || path.startsWith(`${home}/`)) {
            path = `~${path.slice(home.length)}`;
        }

        // build result e.g. ~$
        return `${PREFABS.dir_name}${path}${STYLE.reset_all}${this.#prompt_suffix}`;
    }

    async insert_prompt(newline = true) {
        const term = this.#term;

        if (newline) {
            term.write("\n");
        }

        // resolve a promise when writing is complete
        await new Promise<void>((resolve) => {
            term.write(this.get_prompt_string(), () => {
                resolve();
            });
        });
    }
}
