import nodepath from "path";

import { launch_options } from "./args";

// thanks https://stackoverflow.com/a/26227660/19678893
const appdata_root = process.env.APPDATA || (process.platform == "darwin" ? process.env.HOME + "/Library/Application Support" : process.env.HOME + "/.config");

const data_root = launch_options.root ?? nodepath.join(appdata_root, "ollieos");

// returns the path relative to the directory ollieos keeps its data in
export const data_path = (path: string): string => {
    return nodepath.join(data_root, path);
}
