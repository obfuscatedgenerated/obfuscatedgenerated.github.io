import {ANSI} from "@ollieos/lib/ansi";
import type { Program } from "@ollieos/kernel/types";
import {parse_args} from "@ollieos/lib/args";
import {
    helper_completion_directories,
    helper_completion_options,
    helper_completion_paths
} from "@ollieos/lib/completion_helpers";

// supports both numeric and string comparisons, but numeric comparisons are preferred for numbers
const compare = (left: string, right: string): number => {
    const [left_number, right_number] = [left, right].map((value) => value.trim() === "" ? NaN : Number(value));

    if (Number.isNaN(left_number) || Number.isNaN(right_number)) {
        return left.localeCompare(right, "en", {numeric: true});
    }

    return left_number - right_number;
};

const COMPARATORS: Record<string, (left: string, right: string) => boolean> = {
    "==": (left, right) => left === right,
    "!=": (left, right) => left !== right,
    "<": (left, right) => compare(left, right) < 0,
    "<=": (left, right) => compare(left, right) <= 0,
    ">": (left, right) => compare(left, right) > 0,
    ">=": (left, right) => compare(left, right) >= 0,
};

const CHECKS = ["empty", "exists", "file", "dir"];

export default {
    name: "test",
    description: "Test an expression.",
    usage_suffix: "[left comparator right] | [check value]",
    arg_descriptions: {
        "Comparators:": {
            "==": "The values are the same.",
            "!=": "The values are different.",
            "< <= > >=": "The left value is less or more than the right one."
        },
        "Checks:": {
            "empty": "The value is empty.",
            "exists": "The path exists.",
            "file": "The path is a file.",
            "dir": "The path is a directory."
        }
    },
    compat: "3.0.0",
    completion: async (data) => {
        if (data.arg_index === 0) {
            return helper_completion_options(CHECKS)(data);
        }

        if (data.arg_index > 1) {
            return [];
        }

        // the first argument decides whether this is a check's value or a comparator
        switch (data.args[0]) {
            case "empty":
                return [];
            case "exists":
            case "file":
                return helper_completion_paths(data);
            case "dir":
                return helper_completion_directories(data);
            default:
                return helper_completion_options(Object.keys(COMPARATORS))(data);
        }
    },
    main: async (data) => {
        // extract from data to make code less verbose
        const { args, term, kernel } = data;

        // extract from ANSI to make code less verbose
        const { PREFABS, STYLE } = ANSI;

        if (args.length === 1) {
            // only use argparser to handle -h, otherwise negative values are treated as flags and will cause an error
            // everything here is positional anyway so doesn't matter
            const {exit_code} = await parse_args(data);
            if (exit_code !== null) {
                if (exit_code === 0 || exit_code === 1) {
                    // don't confuse the test result
                    return 3;
                } else {
                    return exit_code;
                }
            }
        }

        // if the middle argument is a comparator, then we are doing a comparison
        if (args.length === 3 && args[1] in COMPARATORS) {
            const [left, comparator, right] = args;
            const result = COMPARATORS[comparator](left, right);
            return result ? 0 : 1;
        }

        if (args.length === 2) {
            // if the first argument is a check, then we are doing a check
            const check_name = args[0];

            const fs = kernel.get_fs();

            switch (check_name) {
                case "empty": {
                    const value = args[1] ?? "";
                    return value === "" ? 0 : 1;
                }
                case "exists": {
                    const value = args[1] ?? "";
                    const abs_path = fs.absolute(value);
                    return await fs.exists(abs_path) ? 0 : 1;
                }
                case "file": {
                    const value = args[1] ?? "";
                    const abs_path = fs.absolute(value);
                    return (await fs.exists(abs_path) && !(await fs.dir_exists(abs_path))) ? 0 : 1;
                }
                case "dir": {
                    const value = args[1] ?? "";
                    const abs_path = fs.absolute(value);
                    return await fs.dir_exists(abs_path) ? 0 : 1;
                }
                default: {
                    term.writeln(`${PREFABS.error}Invalid check: ${check_name}${STYLE.reset_all}`);
                    return 2;
                }
            }
        }

        term.writeln(`${PREFABS.error}Invalid arguments.${STYLE.reset_all}`);
        return 2;
    }
} satisfies Program;