import "./chunk-77J4NURK.js";

// packages/lib/src/completion_helpers.ts
var complete_path = async (partial, fs, dirs_only = false) => {
  const split_at = partial.lastIndexOf("/") + 1;
  const typed_dir = partial.slice(0, split_at);
  const prefix = partial.slice(split_at);
  const dir = typed_dir === "" ? fs.get_cwd() : fs.absolute(typed_dir);
  let names;
  try {
    names = await fs.list_dir(dir);
  } catch {
    return [];
  }
  const show_hidden = prefix.startsWith(".");
  const matches = names.filter((name) => name.startsWith(prefix) && (show_hidden || !name.startsWith(".")));
  const are_dirs = await Promise.all(matches.map((name) => fs.dir_exists(fs.join(dir, name))));
  return matches.map((name, match_index) => typed_dir + name + (are_dirs[match_index] ? "/" : "")).filter((path) => !dirs_only || path.endsWith("/"));
};
var helper_completion_paths = (data) => complete_path(data.current_partial, data.kernel.get_fs());
var helper_completion_directories = (data) => complete_path(data.current_partial, data.kernel.get_fs(), true);
var helper_completion_options = (options) => {
  return async function* (data) {
    const { current_partial } = data;
    for (const option of options) {
      if (option.startsWith(current_partial)) {
        yield option;
      }
    }
  };
};
var helper_completion_options_ordered = (options) => {
  return async function* (data) {
    const { current_partial, arg_index } = data;
    const options_at_index = options[arg_index] || [];
    for (const option of options_at_index) {
      if (option.startsWith(current_partial)) {
        yield option;
      }
    }
  };
};
export {
  complete_path,
  helper_completion_directories,
  helper_completion_options,
  helper_completion_options_ordered,
  helper_completion_paths
};
