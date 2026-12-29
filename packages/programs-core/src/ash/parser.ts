import {AshMemory} from "./memory";
import type {ParsedCommandLine} from "@ollieos/kernel";

export interface LineParseResultCommand extends ParsedCommandLine {
    type: "command";
}

export interface LineParseResultVarAssignment {
    type: "var";

    var_name: string;
    var_value: string;
}

export type LineParseResult = LineParseResultCommand | LineParseResultVarAssignment | null;

const VAR_ASSIGNMENT_REGEX = /^([a-zA-Z0-9_]+)=(.+)$/;

export const parse_line = (line: string, memory?: AshMemory): LineParseResult => {
    if (line.length === 0) {
        // if the line is empty, nothing to parse
        return null;
    }

    // TODO: handle multiple commands separated by semicolons

    // remove leading and trailing whitespace and split by spaces, unless contained in single or double quotes
    // TODO: use a proper stack based parser for readability and maintainability
    const raw_parts = line.split(/ +(?=(?:(?:[^"']*["'][^"']*["'])*[^"']*$))/);
    const sub = line.trim().split(/ +(?=(?:(?:[^"']*["'][^"']*["'])*[^"']*$))/);

    // handle aliases
    // for each part, check if it's an alias, and if so, replace it with the value
    // if the value ends with a space, check the next part as well
    for (let i = 0; i < sub.length; i++) {
        const part = sub[i];
        const alias_value = memory ? memory.get_alias(part) : undefined;

        if (!alias_value) {
            // not an alias, abort (alias only applies to the first word unless chaining)
            break;
        }

        // split the alias value into parts
        const alias_parts = alias_value.split(/ +(?=(?:(?:[^"']*["'][^"']*["'])*[^"']*$))/);

        // if ends with a space, remove the trailing empty part
        if (alias_value.endsWith(" ")) {
            alias_parts.pop();
        }

        // remove the current part and insert the alias parts
        sub.splice(i, 1, ...alias_parts);

        // adjust the index to account for the new parts
        i += alias_parts.length - 1;

        // if the alias value ends with a space, check the next part as well
        if (!alias_value.endsWith(" ")) {
            break;
        }
    }

    const skip_variable_sub_idxs: number[] = [];

    // remove quotes from arguments if starting and ending with quotes
    // if they are single quotes then disable substitution
    for (let i = 0; i < sub.length; i++) {
        if (i === 0) {
            // skip the first argument (the command)
            continue;
        }

        const arg = sub[i];

        if (arg.startsWith("\"") && arg.endsWith("\"")) {
            sub[i] = arg.slice(1, -1);
        }

        if (arg.startsWith("'") && arg.endsWith("'")) {
            sub[i] = arg.slice(1, -1);
            skip_variable_sub_idxs.push(i - 1); // skip variable substitution for this argument (adjust for slice)
        }
    }

    // the first word is the command, the rest are arguments
    const command = sub[0];

    if (command === "#") {
        // if the command is a comment, just ignore
        return null;
    }

    // determine if the line is a variable assignment with regex
    if (command.includes("=")) {
        const match = line.match(VAR_ASSIGNMENT_REGEX);

        if (match) {
            const var_name = match[1];
            let var_value = match[2];

            // remove single or double quotes from the value
            // TODO: make this more unixy when we add semicolons
            if (var_value.startsWith("'") || var_value.startsWith("\"")) {
                var_value = var_value.slice(1, -1);
            }

            // this is a variable assignment
            return {
                type: "var",

                var_name,
                var_value
            }
        }
    }

    const args = sub.slice(1);

    // if the last arg value is &, run in bg and remove it from args BEFORE variable substitution
    let run_in_bg = false;
    if (args.length > 0 && args[args.length - 1] === "&") {
        run_in_bg = true;
        args.pop();
    }

    const unsubbed_args = args.slice();

    // substitute args with variables
    for (let arg_idx = 0; arg_idx < args.length; arg_idx++) {
        if (skip_variable_sub_idxs.includes(arg_idx)) {
            // skip variable substitution for this argument
            continue;
        }

        let arg = args[arg_idx];

        // replaces any instance of $VAR or ${VAR} with the value of the variable VAR (alphabetical only except special var $?)
        // TODO: backslash to escape dollar sign without using single quotes
        arg = arg.replace(/\$(\w+|\?)|\$\{([^}]+)\}/g, (match, var1, var2) => {
            const var_name = var1 || var2;
            const var_value = memory ? memory.get_variable(var_name) : undefined;

            if (var_value === undefined) {
                // unset variables are empty
                // without a shell there is nowhere to look them up, so leave them as the original text
                return memory ? "" : match;
            }

            return var_value;
        });

        args[arg_idx] = arg;
    }

    // this is a command
    return {
        type: "command",

        command,
        args,
        unsubbed_args,
        raw_parts,
        run_in_bg
    };
}

// check if the script has balanced if/end statements
export const check_ifs = (script: string): {valid: true} | {valid: false, line: number, kind: "if" | "end"} => {
    // stack will hold line numbers of if statements, and pop them when we see an end statement
    const stack: number[] = [];

    for (let line_idx = 0; line_idx < script.split("\n").length; line_idx++) {
        const line = script.split("\n")[line_idx].trim();
        const words = line.split(/ +(?=(?:(?:[^"']*["'][^"']*["'])*[^"']*$))/);

        if (words[0] === "if") {
            stack.push(line_idx + 1); // push line number (1-indexed)
        } else if (words[0] === "end") {
            if (stack.length === 0) {
                // unmatched end statement
                return {valid: false, line: line_idx + 1, kind: "end"};
            }

            stack.pop();
        }
    }

    if (stack.length > 0) {
        // unmatched if statement
        return {valid: false, line: stack[stack.length - 1], kind: "if"};
    }

    return {valid: true};
};

export const validate_script = (script: string): {valid: true} | {valid: false, message: string} => {
    const if_check = check_ifs(script);

    if (!if_check.valid) {
        return {valid: false, message: `Unmatched ${if_check.kind} statement on line ${if_check.line}`};
    }

    return {valid: true};
}

export class ConditionState {
    skipping = false;
    #branch_taken = false;
    #skip_depth = 0;

    async on_if(check: () => Promise<boolean>) {
        if (this.skipping) {
            this.#skip_depth++;
            return;
        }

        this.skipping = !await check();
        this.#branch_taken = false;
    }

    #can_take_branch(): boolean {
        if (!this.skipping) {
            this.skipping = true;
            this.#branch_taken = true;
            return false;
        }

        return this.#skip_depth === 0 && !this.#branch_taken;
    }

    async on_else_if(check: () => Promise<boolean>) {
        if (this.#can_take_branch()) {
            this.skipping = !await check();
        }
    }

    on_else() {
        if (this.#can_take_branch()) {
            this.skipping = false;
        }
    }

    on_end() {
        if (this.#skip_depth > 0) {
            this.#skip_depth--;
            return;
        }

        this.skipping = false;
    }
}
