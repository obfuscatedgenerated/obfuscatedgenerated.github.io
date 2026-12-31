import type { Program } from "@ollieos/kernel/types";
import { parse_args } from "@ollieos/lib/args";

import { get_memory_usage } from "@ollieos/lib/memory";

const LABEL_WIDTH = 6;
const COLUMN_WIDTH = 14;
const UNITS = ["B", "Ki", "Mi", "Gi", "Ti"];

const format_human = (bytes: number): string => {
    let value = bytes;
    let unit_index = 0;

    while (value >= 1024 && unit_index < UNITS.length - 1) {
        value /= 1024;
        unit_index++;
    }

    const decimals = unit_index === 0 ? 0 : 1;
    return `${value.toFixed(decimals)}${UNITS[unit_index]}`;
};

const format_row = (label: string, cells: string[]): string =>
    label.padEnd(LABEL_WIDTH) + cells.map((cell) => cell.padStart(COLUMN_WIDTH)).join("");

export default {
    name: "free",
    description: "Prints the memory usage of the system.",
    usage_suffix: "[-h] [-b]",
    arg_descriptions: {
        "Flags:": {
            "-h": "Print this help message.",
            "-b, --bytes": "Print memory usage in bytes."
        }
    },
    compat: "3.0.0",
    main: async (data) => {
        // extract from data to make code less verbose
        const { term } = data;

        const { flags, exit_code } = await parse_args(data, {
            bytes: ["-b", "--bytes"],
        });

        if (exit_code !== null) {
            return exit_code;
        }

        const { used, limit } = get_memory_usage();
        const available = used !== null && limit !== null ? limit - used : null;

        const format_cell = (bytes: number | null): string => {
            if (bytes === null) {
                return "unknown";
            }

            return flags.bytes ? String(bytes) : format_human(bytes);
        };

        term.writeln(format_row("", ["total", "used", "available"]));
        term.writeln(format_row("Mem:", [limit, used, available].map(format_cell)));

        return 0;
    }
} satisfies Program;
