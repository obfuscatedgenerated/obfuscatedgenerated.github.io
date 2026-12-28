import {AbstractFileSystem} from "@ollieos/kernel/filesystem";

import {Program} from "@ollieos/kernel/types";

const setup_boot = async (fs: AbstractFileSystem) => {
    // create boot directory if it doesn't exist
    const absolute_boot = fs.absolute("/boot");
    if (!(await fs.dir_exists(absolute_boot))) {
        await fs.make_dir(absolute_boot);
    }

    // create init file if it doesn't exist
    const init_content = "ignition";
    const absolute_init = fs.absolute("/boot/init");
    if (!(await fs.exists(absolute_init))) {
        await fs.write_file(absolute_init, init_content);
    }

    // create etc directory if it doesn't exist
    const absolute_etc = fs.absolute("/etc");
    if (!(await fs.dir_exists(absolute_etc))) {
        await fs.make_dir(absolute_etc);
    }

    // create boot_target file if it doesn't exist
    const boot_target_content = "jetty";
    const absolute_boot_target = fs.absolute("/etc/boot_target");
    if (!(await fs.exists(absolute_boot_target))) {
        await fs.write_file(absolute_boot_target, boot_target_content);
    }

    // create default_shell file if it doesn't exist
    const default_shell_content = "ash --login";
    const absolute_default_shell = fs.absolute("/etc/default_shell");
    if (!(await fs.exists(absolute_default_shell))) {
        await fs.write_file(absolute_default_shell, default_shell_content);
    }

    // create sys directory if it doesn't exist
    const absolute_sys = fs.absolute("/sys");
    if (!(await fs.dir_exists(absolute_sys))) {
        await fs.make_dir(absolute_sys);
    }

    // create privilege_agent file if it doesn't exist
    const privilege_agent_content = "default_privilege_agent";
    const absolute_privilege_agent = fs.absolute("/sys/privilege_agent");
    if (!(await fs.exists(absolute_privilege_agent))) {
        await fs.write_file(absolute_privilege_agent, privilege_agent_content);
    }

    // create /etc/services directory if it doesn't exist
    const absolute_services = fs.absolute("/etc/services");
    if (!(await fs.dir_exists(absolute_services))) {
        await fs.make_dir(absolute_services);
    }

    // create /etc/services/privileged directory if it doesn't exist
    const absolute_privileged_services = fs.absolute("/etc/services/privileged");
    if (!(await fs.dir_exists(absolute_privileged_services))) {
        await fs.make_dir(absolute_privileged_services);
    }

    // create /etc/enable_services file if it doesn't exist
    const enable_services_content = "# List service IDs in this file to explicitly enable them at boot. Services not set to auto-start and aren't listed in this file won't be started at boot. This file overrides disable_services, but is overridden by auto-start services. Lines starting with # are comments.\n\n";
    const absolute_enable_services = fs.absolute("/etc/enable_services");
    if (!(await fs.exists(absolute_enable_services))) {
        await fs.write_file(absolute_enable_services, enable_services_content);
    }

    // create /etc/disable_services file if it doesn't exist
    const disabled_services_content = "# List service IDs of auto-starting services in this file to explicitly disable them at boot. Services set to auto-start that are listed in this file won't be started at boot. This file is overridden by enable_services. Lines starting with # are comments.\n\n";
    const absolute_disabled_services = fs.absolute("/etc/disable_services");
    if (!(await fs.exists(absolute_disabled_services))) {
        await fs.write_file(absolute_disabled_services, disabled_services_content);
    }
}

const migrate_rc_profile = async (fs: AbstractFileSystem) => {
    // if .ollie_profile exists, and .ash_profile doesn't, rename it to .ash_profile
    const absolute_ollie_profile = fs.absolute("~/.ollie_profile");
    const absolute_ash_profile = fs.absolute("~/.ash_profile");
    if (await fs.exists(absolute_ollie_profile) && !(await fs.exists(absolute_ash_profile))) {
        await fs.move_file(absolute_ollie_profile, absolute_ash_profile);
    }

    // if .ollierc exists, and .ashrc doesn't, rename it to .ashrc
    const absolute_ollierc = fs.absolute("~/.ollierc");
    const absolute_ashrc = fs.absolute("~/.ashrc");
    if (await fs.exists(absolute_ollierc) && !(await fs.exists(absolute_ashrc))) {
        await fs.move_file(absolute_ollierc, absolute_ashrc);
    }
};

const setup_bin = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program>) => {
    // create bin directory if it doesn't exist
    const absolute_bin = fs.absolute("/bin");
    if (!(await fs.dir_exists(absolute_bin))) {
        await fs.make_dir(absolute_bin);
    }

    // for each builtin program, put the json metadata in /bin/<program_name>.json
    // the code goes in /bin/<program_name>.js where the platform provides it (see builtin_code.ts), otherwise the kernel runs its own copy
    for (const [program_name, prog] of Object.entries(builtin_programs)) {
        const program = prog as Program;
        const program_metadata = {
            ...program,
            main: undefined,
            completion: undefined,
        };

        const program_metadata_json = JSON.stringify(program_metadata, null, 2);
        const program_metadata_file = fs.join(absolute_bin, `${program_name}.json`);
        await fs.write_file(program_metadata_file, program_metadata_json, true);
    }

    // remove any files in /bin that are not in the builtin programs list
    const bin_files = await fs.list_dir(absolute_bin);
    for (const file of bin_files) {
        const file_name = file.split("/").pop() || "";
        const program_name = file_name.replace(/\.(json|js)$/, "");
        if (!(program_name in builtin_programs)) {
            await fs.delete_file(fs.join(absolute_bin, file_name));
        }
    }
};

const setup_tmp = async (fs: AbstractFileSystem) => {
    // TODO: opening another tab will wipe all /tmp. solve this later when adding mounts + tmpfs (in memory)
    if (await fs.dir_exists("/tmp")) {
        await fs.delete_dir("/tmp", true);
    }

    await fs.make_dir("/tmp");
};

/**
 * Sets up what any OllieOS system needs to boot and run its programs: /boot/init, /etc/boot_target, program icons, and /bin from the given builtins.
 * @param builtin_programs The builtins to describe in /bin, or null to leave /bin alone (e.g. when its files are copied from elsewhere, as for a guest).
 */
export const core_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program> | null) => {
    await setup_tmp(fs);
    await setup_boot(fs);

    if (builtin_programs) {
        await setup_bin(fs, builtin_programs);
    }

    await migrate_rc_profile(fs);
};
