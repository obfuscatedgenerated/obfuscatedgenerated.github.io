import type { Program } from "@ollieos/kernel/types";

const parse = (content: string): Record<string, string> => {
    const vars: Record<string, string> = {};
    for (const line of content.split("\n")) {
        const [key, ...rest] = line.split("=");
        if (key && rest.length > 0) {
            vars[key] = rest.join("=");
        }
    }

    return vars;
};

const serialise = (vars: Record<string, string>): string => {
    return Object.entries(vars).map(([key, val]) => `${key}=${val}`).join("\n");
};

export default {
    name: "persist",
    description: "Persists a variable to .ashpersist, so it is available in future sessions.",
    usage_suffix: "name [value] | --load [names...]",
    arg_descriptions: {
        "Arguments:": {
            "name": "The name of the variable to persist.",
            "value": "The value to set the variable to. If not provided, the variable will be persisted with its current value."
        },
        "Flags:": {
            "--load": "Load variables from .ashpersist. If names are provided, only load those variables."
        }
    },
    compat: "3.0.0",
    completion: async () => [],
    main: async (data) => {
        // extract from data to make code less verbose
        const { shell, args, term, kernel } = data;

        if (!shell) {
            term.writeln("No shell available");
            return 1;
        }

        const fs = kernel.get_fs();
        const path = fs.absolute("~/.ashpersist");

        if (args[0] === "--load") {
            // read mode

            if (!(await fs.exists(path))) {
                return 0;
            }

            const content = await fs.read_file(path) as string;
            const vars = parse(content);

            if (args.length > 1) {
                // load only specified variables
                for (const name of args.slice(1)) {
                    if (vars[name] !== undefined) {
                        shell.memory.set_variable(name, vars[name]);
                    }
                }
            } else {
                // load all variables
                for (const [name, value] of Object.entries(vars)) {
                    shell.memory.set_variable(name, value);
                }
            }

            return 0;
        }

        // write mode

        const [name, value] = args;

        if (!name) {
            term.writeln("No variable name provided");
            return 1;
        }

        // if value is not provided, get the current value of the variable
        const var_value = value ?? shell.memory.get_variable(name);

        if (var_value === undefined) {
            term.writeln(`Variable ${name} does not exist`);
            return 1;
        }

        let existing_content = "";
        if (await fs.exists(path)) {
            existing_content = await fs.read_file(path) as string;
        }

        const existing_vars = parse(existing_content);

        // update the variable in the object
        existing_vars[name] = var_value;

        // update the file
        const new_content = serialise(existing_vars);
        await fs.write_file(path, new_content);

        // update the variable in the shell memory in case it changed in this command (or didnt exist before)
        shell.memory.set_variable(name, var_value);

        return 0;
    }
} satisfies Program;
