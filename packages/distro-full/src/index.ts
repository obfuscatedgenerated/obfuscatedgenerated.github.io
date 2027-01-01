// everything, with the core and standard programs, and the portfolio

import type {AbstractFileSystem} from "@ollieos/kernel/filesystem";
import type {Program} from "@ollieos/kernel/types";

import * as core_programs from "@ollieos/programs-core";
import {core_fs_setup} from "@ollieos/programs-core/fs_setup";

import * as standard_programs from "@ollieos/programs-standard";
import {standard_fs_setup} from "@ollieos/programs-standard/fs_setup";

import * as portfolio_programs from "@ollieos/portfolio/programs";
import {portfolio_fs_setup} from "@ollieos/portfolio/fs_setup";

export const distro_programs = {...core_programs, ...standard_programs, ...portfolio_programs};

/**
 * Creates the files the system needs.
 * @param builtin_programs The programs to put in /bin, including any the app adds itself.
 * @param with_code The names of programs whose code is already in /bin, so they are left alone.
 */
export const distro_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program>, with_code?: ReadonlySet<string>) => {
    await core_fs_setup(fs, builtin_programs, with_code);
    await standard_fs_setup(fs);
    await portfolio_fs_setup(fs);
};

export {guest_systems} from "./guest_systems";
export {write_virtual_program} from "@ollieos/programs-core/fs_setup";
