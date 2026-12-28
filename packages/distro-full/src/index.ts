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
 * @param builtin_programs The programs to describe in /bin, including any the app adds itself.
 */
export const distro_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program>) => {
    await core_fs_setup(fs, builtin_programs);
    await standard_fs_setup(fs);
    await portfolio_fs_setup(fs);
};

export {guest_systems} from "./guest_systems";
