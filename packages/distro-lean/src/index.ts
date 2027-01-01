// the least that makes a usable system with just the core programs

import type {AbstractFileSystem} from "@ollieos/kernel/filesystem";
import type {Program} from "@ollieos/kernel/types";

import * as core_programs from "@ollieos/programs-core";
import {core_fs_setup} from "@ollieos/programs-core/fs_setup";

export const distro_programs = {...core_programs};

/**
 * Creates the files the system needs.
 * @param builtin_programs The programs to put in /bin, including any the app adds itself.
 * @param with_code The names of programs whose code is already in /bin, so they are left alone.
 */
export const distro_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program> | null, with_code?: ReadonlySet<string>) => {
    await core_fs_setup(fs, builtin_programs, with_code);

    // write an empty motd file to silence the error
    await fs.write_file("/etc/motd.txt", "");
};
