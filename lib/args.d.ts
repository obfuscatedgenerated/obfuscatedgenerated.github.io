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
type FlagValue<Option extends FlagOption> = Option extends {
    takes_value: true;
    repeat: true;
} ? string[] : Option extends {
    takes_value: true;
} ? string | undefined : boolean;
/** @group Arguments */
export interface SplitArgs<Options extends FlagOptions> {
    /** The value of each flag. False, undefined or an empty list if it wasn't used. */
    flags: {
        -readonly [Name in keyof Options]: FlagValue<Options[Name]>;
    };
    /** The arguments that aren't flags, in order. */
    positionals: string[];
    /** What the user got wrong, to show them. Null if nothing. */
    error: string | null;
}
/**
 * Splits arguments into flags and everything else, without printing anything. Most programs want {@link parse_args}.
 *
 * @group Arguments
 */
export declare const split_args: <const Options extends FlagOptions>(args: readonly string[], options: Options) => SplitArgs<Options>;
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
            process: {
                kill(exit_code: number): unknown;
            };
        }>;
    };
    process: {
        source_command: {
            command: string;
        };
    };
    term: {
        writeln(text: string): unknown;
    };
}
/**
 * Runs the help command.
 *
 * @param program The program to show help for. Defaults to the one that is running.
 * @returns The exit code to return from main.
 * @group Arguments
 */
export declare const show_help: ({ kernel, process, shell }: Pick<ArgsData, "kernel" | "process" | "shell">, program?: string) => Promise<number>;
/** @group Arguments */
export interface ParsedArgs<Options extends FlagOptions> extends Omit<SplitArgs<Options>, "error"> {
    /** If this isn't null, there is nothing left for the program to do, so return it from main. Either the user asked for help, or they got something wrong and have been told what. */
    exit_code: number | null;
}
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
export declare const parse_args: <const Options extends FlagOptions>(data: ArgsData, options?: Options, { help }?: {
    help?: boolean | undefined;
}) => Promise<ParsedArgs<Options>>;
export {};
