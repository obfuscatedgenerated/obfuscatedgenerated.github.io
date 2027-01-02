import nodepath from "node:path";

interface LaunchOptions {
    /** The folder to keep files in, instead of the one in app data. */
    root: string | null;
    no_clear: boolean;
}

// when run from source, pnpm runs scripts in the package's folder, so a given path is resolved from where pnpm was run instead
const launch_dir = (!process.env.OLLIEOS_BUNDLED && process.env.INIT_CWD) || process.cwd();

const fail = (message: string): never => {
    process.stderr.write(`${message}\n`);
    process.exit(1);
};

const parse_args = (args: string[]): LaunchOptions => {
    const options: LaunchOptions = {root: null, no_clear: false};

    while (args.length > 0) {
        const arg = args.shift()!;

        switch (arg) {
            // npm can pass on the one that separates its own options
            case "--":
                break;
            case "--no-clear":
                options.no_clear = true;
                break;
            case "--root": {
                const folder = args.shift() || fail("--root needs a folder, e.g. --root my_folder");
                options.root = nodepath.resolve(launch_dir, folder);
                break;
            }
            default:
                fail(`Unknown option: ${arg}`);
        }
    }

    return options;
};

/**
 * The options that OllieOS was started with.
 */
export const launch_options = parse_args(process.argv.slice(2));
