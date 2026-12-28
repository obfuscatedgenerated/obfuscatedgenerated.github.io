/**
 * Reads the flags and other arguments a program was run with.
 *
 * @module
 */
import {ANSI} from "./ansi";

/**
 * A flag a program takes. One that is only on or off can be written as just its name (e.g. "-n"), or a list of names (e.g. ["-f", "--force"]).
 *
 * @group Arguments
 */
export type FlagOption = string | readonly string[] | {
    /** The name of the flag, or a list if it has more than one. */
    flag: string | readonly string[];

    /** Whether the flag is followed by a value. */
    takes_value?: boolean;

    /** Whether the flag can be used more than once, giving a list of values. Only for flags that take a value. */
    repeat?: boolean;
};

/** @group Arguments */
export type FlagOptions = Record<string, FlagOption>;

type FlagValue<Option extends FlagOption> =
    Option extends {takes_value: true, repeat: true} ? string[]
    : Option extends {takes_value: true} ? string | undefined
    : boolean;

/** @group Arguments */
export interface SplitArgs<Options extends FlagOptions> {
    /** The value of each flag. False, undefined or an empty list if it wasn't used. */
    flags: {-readonly [Name in keyof Options]: FlagValue<Options[Name]>};

    /** The arguments that aren't flags, in order. */
    positionals: string[];

    /** What the user got wrong, to show them. Null if nothing. */
    error: string | null;
}

const normalise_option = (option: FlagOption): {names: readonly string[], takes_value: boolean, repeat: boolean} => {
    if (typeof option === "string") {
        return {names: [option], takes_value: false, repeat: false};
    }

    if (!("flag" in option)) {
        return {names: option, takes_value: false, repeat: false};
    }

    const {flag, takes_value = false, repeat = false} = option;
    return {names: typeof flag === "string" ? [flag] : flag, takes_value, repeat};
};

/**
 * Splits arguments into flags and everything else, without printing anything. Most programs want {@link parse_args}.
 *
 * @group Arguments
 */
export const split_args = <const Options extends FlagOptions>(args: readonly string[], options: Options): SplitArgs<Options> => {
    const values: Record<string, boolean | string | string[] | undefined> = {};
    const flags_by_name = new Map<string, {key: string, takes_value: boolean, repeat: boolean}>();

    for (const [key, option] of Object.entries(options)) {
        const {names, takes_value, repeat} = normalise_option(option);

        for (const name of names) {
            flags_by_name.set(name, {key, takes_value, repeat});
        }

        if (!takes_value) {
            values[key] = false;
        } else {
            values[key] = repeat ? [] : undefined;
        }
    }

    const positionals: string[] = [];
    const get_result = (error: string | null) => ({flags: values, positionals, error}) as SplitArgs<Options>;

    const remaining = [...args];
    while (remaining.length > 0) {
        const arg = remaining.shift()!;

        if (arg === "--") {
            positionals.push(...remaining);
            break;
        }

        // a dash on its own is an ordinary argument
        if (!arg.startsWith("-") || arg === "-") {
            positionals.push(arg);
            continue;
        }

        // -rf is short for -r -f, unless there is a flag called -rf
        const is_combined = !flags_by_name.has(arg) && !arg.startsWith("--");
        const names = is_combined ? [...arg.slice(1)].map((letter) => `-${letter}`) : [arg];

        for (const [name_index, name] of names.entries()) {
            const flag = flags_by_name.get(name);
            if (!flag) {
                return get_result(`Unknown flag: ${name}`);
            }

            if (!flag.takes_value) {
                values[flag.key] = true;
                continue;
            }

            // the value is the rest of the argument (e.g. -oout.txt), or the next one
            const attached_value = is_combined ? arg.slice(name_index + 2) : "";
            const value = attached_value !== "" ? attached_value : remaining.shift();
            if (value === undefined) {
                return get_result(`Expected a value after ${name}.`);
            }

            if (flag.repeat) {
                (values[flag.key] as string[]).push(value);
            } else {
                values[flag.key] = value;
            }

            break;
        }
    }

    return get_result(null);
};

/**
 * The parts of a program's data needed to read its arguments. Written out here so that lib doesn't depend on the kernel.
 *
 * @group Arguments
 */
export interface ArgsData {
    args: readonly string[];
    shell?: unknown;

    kernel: {
        spawn(command: string, args?: string[], shell?: unknown): Promise<{
            completion: Promise<number>;
            process: {kill(exit_code: number): unknown};
        }>;
    };

    process: {source_command: {command: string}};
    term: {writeln(text: string): unknown};
}

/**
 * Runs the help command.
 *
 * @param program The program to show help for. Defaults to the one that is running.
 * @returns The exit code to return from main.
 * @group Arguments
 */
export const show_help = async ({kernel, process, shell}: Pick<ArgsData, "kernel" | "process" | "shell">, program = process.source_command.command): Promise<number> => {
    const help = await kernel.spawn("help", [program], shell);
    const exit_code = await help.completion;
    help.process.kill(exit_code);
    return exit_code;
};

/** @group Arguments */
export interface ParsedArgs<Options extends FlagOptions> extends Omit<SplitArgs<Options>, "error"> {
    /** If this isn't null, there is nothing left for the program to do, so return it from main. Either the user asked for help, or they got something wrong and have been told what. */
    exit_code: number | null;
}

// can't clash with the name of a program's own flag, as it isn't one anybody would write
const HELP_KEY = "show help";

/**
 * Reads the arguments a program was run with. Flags can be anywhere, and those with one letter can be combined (e.g. -rf).
 * Everything after -- is kept as it is, for arguments that start with a dash. A program with no flags of its own can leave the options out.
 *
 * -h and --help show the program's help. A program can use either for its own flag instead, or turn both off with `{help: false}`.
 *
 * @example
 * const {flags, positionals, exit_code} = await parse_args(data, {
 *     overwrite: "-o",
 *     quiet: ["-q", "--quiet"],
 *     method: {flag: "-X", takes_value: true},
 *     headers: {flag: "-H", takes_value: true, repeat: true},
 * });
 *
 * if (exit_code !== null) {
 *     return exit_code;
 * }
 *
 * @group Arguments
 */
export const parse_args = async <const Options extends FlagOptions>(data: ArgsData, options: Options = {} as Options, {help = true} = {}): Promise<ParsedArgs<Options>> => {
    const own_names = Object.values(options).flatMap((option) => normalise_option(option).names);
    const help_names = help ? ["-h", "--help"].filter((name) => !own_names.includes(name)) : [];

    const split = split_args(data.args, {...options, [HELP_KEY]: help_names} as FlagOptions);
    const {[HELP_KEY]: wants_help, ...flags} = split.flags;
    const parsed = {flags: flags as ParsedArgs<Options>["flags"], positionals: split.positionals};

    if (wants_help) {
        return {...parsed, exit_code: await show_help(data)};
    }

    if (split.error !== null) {
        data.term.writeln(`${ANSI.PREFABS.error}${split.error}${ANSI.STYLE.reset_all}`);
        return {...parsed, exit_code: 1};
    }

    return {...parsed, exit_code: null};
};
