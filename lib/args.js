import {
  ANSI
} from "./chunk-J73UG7OU.js";
import "./chunk-77J4NURK.js";

// packages/lib/src/args.ts
var normalise_option = (option) => {
  if (typeof option === "string") {
    return { names: [option], takes_value: false, repeat: false };
  }
  if (!("flag" in option)) {
    return { names: option, takes_value: false, repeat: false };
  }
  const { flag, takes_value = false, repeat = false } = option;
  return { names: typeof flag === "string" ? [flag] : flag, takes_value, repeat };
};
var split_args = (args, options) => {
  const values = {};
  const flags_by_name = /* @__PURE__ */ new Map();
  for (const [key, option] of Object.entries(options)) {
    const { names, takes_value, repeat } = normalise_option(option);
    for (const name of names) {
      flags_by_name.set(name, { key, takes_value, repeat });
    }
    if (!takes_value) {
      values[key] = false;
    } else {
      values[key] = repeat ? [] : void 0;
    }
  }
  const positionals = [];
  const get_result = (error) => ({ flags: values, positionals, error });
  const remaining = [...args];
  while (remaining.length > 0) {
    const arg = remaining.shift();
    if (arg === "--") {
      positionals.push(...remaining);
      break;
    }
    if (!arg.startsWith("-") || arg === "-") {
      positionals.push(arg);
      continue;
    }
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
      const attached_value = is_combined ? arg.slice(name_index + 2) : "";
      const value = attached_value !== "" ? attached_value : remaining.shift();
      if (value === void 0) {
        return get_result(`Expected a value after ${name}.`);
      }
      if (flag.repeat) {
        values[flag.key].push(value);
      } else {
        values[flag.key] = value;
      }
      break;
    }
  }
  return get_result(null);
};
var show_help = async ({ kernel, process, shell }, program = process.source_command.command) => {
  const help = await kernel.spawn("help", [program], shell);
  const exit_code = await help.completion;
  help.process.kill(exit_code);
  return exit_code;
};
var HELP_KEY = "show help";
var parse_args = async (data, options = {}, { help = true } = {}) => {
  const own_names = Object.values(options).flatMap((option) => normalise_option(option).names);
  const help_names = help ? ["-h", "--help"].filter((name) => !own_names.includes(name)) : [];
  const split = split_args(data.args, { ...options, [HELP_KEY]: help_names });
  const { [HELP_KEY]: wants_help, ...flags } = split.flags;
  const parsed = { flags, positionals: split.positionals };
  if (wants_help) {
    return { ...parsed, exit_code: await show_help(data) };
  }
  if (split.error !== null) {
    data.term.writeln(`${ANSI.PREFABS.error}${split.error}${ANSI.STYLE.reset_all}`);
    return { ...parsed, exit_code: 1 };
  }
  return { ...parsed, exit_code: null };
};
export {
  parse_args,
  show_help,
  split_args
};
