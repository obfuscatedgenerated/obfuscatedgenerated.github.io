import { AbstractFileSystem } from "./kernel/filesystem";
import {ANSI} from "./lib/ansi";

import {Program} from "./types";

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

    // create /etc/services/privileged/telnetd.service.json file if it doesn't exist
    const telnetd_service_content = `{
  "name": "Telnet Server",
  "dependencies": [],
  "exec": "telnetd",
  "auto_start": false,
  "oneshot": false,
  "restart": {
    "on": "failure",
    "delay_ms": 1000,
    "max_retries": 5
  }
}`;
    const absolute_telnetd_service = fs.absolute("/etc/services/privileged/telnetd.service.json");
    if (!(await fs.exists(absolute_telnetd_service))) {
        await fs.write_file(absolute_telnetd_service, telnetd_service_content);
    }

    // create /etc/services/fingerd.service.json file if it doesn't exist
    const fingerd_service_content = `{
  "name": "Finger Server",
  "dependencies": [],
  "exec": "fingerd",
  "auto_start": false,
  "oneshot": false,
  "restart": {
    "on": "failure",
    "delay_ms": 1000,
    "max_retries": 5
  }
}`;
    const absolute_fingerd_service = fs.absolute("/etc/services/fingerd.service.json");
    if (!(await fs.exists(absolute_fingerd_service))) {
        await fs.write_file(absolute_fingerd_service, fingerd_service_content);
    }

    // create /etc/services/privileged/sshd.service.json file if it doesn't exist
    const ssh_service_content = `{
  "name": "SSH Server",
  "dependencies": [],
  "exec": "sshd",
  "auto_start": true,
  "oneshot": false,
  "restart": {
    "on": "failure",
    "delay_ms": 1000,
    "max_retries": 5
  }
}`;
    const absolute_ssh_service = fs.absolute("/etc/services/privileged/sshd.service.json");
    if (!(await fs.exists(absolute_ssh_service))) {
        await fs.write_file(absolute_ssh_service, ssh_service_content);
    }

    // create /home/.plan file if it doesn't exist
    const plan_content = "Hello! I am using OllieOS!";
    const absolute_plan = fs.absolute("/home/.plan");
    if (!(await fs.exists(absolute_plan))) {
        await fs.write_file(absolute_plan, plan_content);
    }
}

const setup_motd = async (fs: AbstractFileSystem) => {
    // create etc directory if it doesn't exist
    const absolute_etc = fs.absolute("/etc");
    if (!(await fs.dir_exists(absolute_etc))) {
        await fs.make_dir(absolute_etc);
    }

    // create motd file if it doesn't exist
    const motd_content = `┌─ Welcome to ${ANSI.STYLE.italic + ANSI.STYLE.bold + ANSI.FG.magenta}OllieOS...${ANSI.STYLE.reset_all} ───────────────────┐
│  ${ANSI.STYLE.bold + ANSI.FG.blue}Type ${ANSI.PREFABS.program_name}help${ANSI.STYLE.no_italic + ANSI.FG.blue} for a list of commands.${ANSI.STYLE.reset_all}        │
│  ${ANSI.STYLE.bold + ANSI.FG.blue}Type ${ANSI.PREFABS.program_name}mefetch${ANSI.STYLE.no_italic + ANSI.FG.blue} for info about me.${ANSI.STYLE.reset_all}          │
│  ${ANSI.STYLE.bold + ANSI.FG.blue}Type ${ANSI.PREFABS.program_name}cd projects${ANSI.STYLE.no_italic + ANSI.FG.blue} to view project info.${ANSI.STYLE.reset_all}   │
│  ${ANSI.STYLE.bold + ANSI.FG.blue}Type ${ANSI.PREFABS.program_name}bugreport${ANSI.STYLE.no_italic + ANSI.FG.blue} to open the bug reporter.${ANSI.STYLE.reset_all} │
└───────────────────────────────────────────┘`;

    const absolute_motd = fs.absolute("/etc/motd.txt");
    if (!(await fs.exists(absolute_motd))) {
        await fs.write_file(absolute_motd, motd_content);
    }
};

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

const setup_credits = async (fs: AbstractFileSystem) => {
    // create credits file
    const credits_content = `
Credits
=======

This website was created by obfuscatedgenerated using the following technologies:

- TypeScript
- xterm.js
- Handlebars.js
- Webpack

As well as the following libraries:

- imgToAscii (modified)
- node-sixel
- @xterm/addon-fit
- @xterm/addon-web-links
- @xterm/addon-image
- xterm-link-provider
- html-to-text
- some code from rss-parser (modified)

Please consult https://ollieg.codes/public/script/3rdpartylicenses.txt for full license information.

The source code is available on GitHub at https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io.
`;

    // only overwrite the file if it doesn't exist or the content is different
    const absolute_credits = fs.absolute("~/credits.txt");
    if (!(await fs.exists(absolute_credits)) || await fs.read_file(absolute_credits) !== credits_content) {
        await fs.write_file(absolute_credits, credits_content, true);
        await fs.set_readonly(absolute_credits, true);
    }
};

// syncs the data repository from the data service (data.ollieg.codes)
const setup_data_repo = async (fs: AbstractFileSystem) => {
    console.log("Syncing data repository...");

    // check if data dir exists locally
    const data_dir = fs.absolute("/var/lib/data");
    let existing_rev = "";
    if (!(await fs.dir_exists(data_dir))) {
        await fs.make_dir(data_dir);
    } else {
        // read the existing revision from version.json
        const version_file = fs.join(data_dir, "version.json");
        if (await fs.exists(version_file)) {
            const version_data = JSON.parse(await fs.read_file(version_file) as string);
            existing_rev = version_data.rev;
        }
    }

    try {
        // fetch the latest revision from the data service
        const svc_version = await fetch("https://data.ollieg.codes/version.json").then(res => res.json());
        const latest_rev = svc_version.rev;

        // if the revisions match, no need to update
        if (existing_rev === latest_rev) {
            console.log("Data repository is already up to date.");
            return;
        }

        // back up existing data folder
        const possible_backup_dir = fs.absolute(`/var/lib/.data.old_${existing_rev}`);
        if (existing_rev) {
            await fs.move_dir(data_dir, possible_backup_dir);
            await fs.make_dir(data_dir);
        }

        // fetch the index file
        const index = await fetch("https://data.ollieg.codes/index.json").then(res => res.json());

        // check if the index file has the optional "groups" field
        if (!index.groups) {
            throw new Error("Index file is missing 'groups' field.");
        }

        // write the index and version file to the data folder
        await fs.write_file(fs.join(data_dir, "index.json"), JSON.stringify(index, null, 2), true);
        await fs.write_file(fs.join(data_dir, "version.json"), JSON.stringify(svc_version, null, 2), true);

        // for each group, fetch the index and then fetch each file listed in its index
        for (const group of index.groups) {
            console.log(`Syncing data group: ${group}`);

            // ensure the group directory exists
            const group_dir = fs.join(data_dir, group);
            if (!(await fs.dir_exists(group_dir))) {
                await fs.make_dir(group_dir);
            }

            // fetch the group index
            const group_index = await fetch(`https://data.ollieg.codes/${group}/index.json`).then(res => res.json());

            // ensure the group index is an array
            if (!Array.isArray(group_index)) {
                throw new Error(`Group index for ${group} is not an array.`);
            }

            // write the group index to the group folder
            await fs.write_file(fs.join(group_dir, "index.json"), JSON.stringify(group_index, null, 2), true);

            // for each file in the group index, fetch the file and write it to the data folder
            for (const entry of group_index) {
                console.log(`  Fetching file: ${entry}.json`);

                const file_data = await fetch(`https://data.ollieg.codes/${group}/${entry}.json`).then(res => res.text());
                const file_path = fs.join(group_dir, `${entry}.json`);

                await fs.write_file(file_path, file_data, true);
            }
        }

        console.log("Data repository synced successfully.");

        // delete backup if exists
        if (await fs.dir_exists(possible_backup_dir)) {
            await fs.delete_dir(possible_backup_dir, true);
        }

        // return new rev
        return latest_rev;
    } catch (e) {
        console.error("Failed to sync data repository:");
        console.error(e);

        // restore backup if exists
        const possible_backup_dir = fs.absolute(`/var/lib/.data.old_${existing_rev}`);
        if (await fs.dir_exists(possible_backup_dir)) {
            console.error("Restoring backup...");
            await fs.move_dir(data_dir, fs.absolute("/var/lib/data.discard"));
            await fs.move_dir(possible_backup_dir, data_dir);
            await fs.delete_dir(fs.absolute("/var/lib/data.discard"), true);
        } else {
            // just delete the data dir in progress to prevent partial data
            await fs.delete_dir(data_dir, true);
        }
    }

    return null;
}

const fetch_file_with_ttl = async (url: string, skip_cache: boolean) => {
    // check if url exists in TTL cache
    const ttl_cache = localStorage.getItem("fetch_ttl_cache");
    const ttl_cache_obj = ttl_cache ? JSON.parse(ttl_cache) : {};

    // if the url's TTL hasn't expired, don't fetch the file
    // saves time acquiring heavy files at startup whilst still allowing for updates at some point
    if (!skip_cache && ttl_cache_obj[url]) {
        if (ttl_cache_obj[url] > Date.now()) {
            return null;
        }
    }

    // fetch the file and convert it to a Uint8Array
    const response = await fetch(url);
    const array_buffer = await response.arrayBuffer();

    // add the url to the TTL cache
    ttl_cache_obj[url] = Date.now() + 1000 * 60 * 60 * 24 * 7; // 1 week
    localStorage.setItem("fetch_ttl_cache", JSON.stringify(ttl_cache_obj));

    return new Uint8Array(array_buffer);
};

const generate_project_folder = async (fs: AbstractFileSystem, base_dir: string, data_projects_dir: string, project_entry: string, project_data: any = null): Promise<boolean> => {
    console.log(`Generating project folder for ${project_entry}...`);

    const project_dir = fs.join(base_dir, project_entry);
    await fs.make_dir(project_dir);

    // generate info.txt
    const info_content = `
${project_data.name}
=${"=".repeat(project_data.name.length)}

${project_data.primary_language ? `Primary Language: ${project_data.primary_language}\n\n` : ""}${project_data.description}
${project_data.live_url ? `\nLive URL: ${project_data.live_url}` : ""}${project_data.repo_url ? `\nRepository: ${project_data.repo_url}` : ""}
`.trim();

    await fs.write_file(fs.join(project_dir, "info.txt"), `\n${info_content}\n`, true);

    // download image with ttl if defined
    // not a fatal failure so don't return false on failure
    if (project_data.image) {
        const file_ext_regex = /\.([a-zA-Z0-9]+)(?:\?|$)/;
        const match = project_data.image.match(file_ext_regex);

        // if theres no file extension, default to png bc why not :)
        const image_ext = match ? match[1] : "png";
        if (image_ext) {
            const absolute_file = fs.join(project_dir, `image.${image_ext}`);
            let content: Uint8Array | null;

            try {
                // if the file doesn't exist, skip the TTL cache
                const skip_cache = !(await fs.exists(absolute_file));

                // fetch the file if TTL cache is expired or doesn't exist
                content = await fetch_file_with_ttl(project_data.image, skip_cache);

                // write the file if content is not null
                if (content) {
                    await fs.write_file(absolute_file, content, true);
                }
            } catch (e) {
                console.error(`Failed to fetch image for project ${project_entry}:`);
                console.error(e);
            }
        } else {
            console.warn(`Project image for ${project_entry} has unsupported file extension; skipping image.`);
        }
    }

    console.log(`Project folder for ${project_entry} generated successfully.`);

    // recurse for sub_projects
    if (project_data.sub_projects && Array.isArray(project_data.sub_projects)) {
        for (const sub_project_entry of project_data.sub_projects) {
            const success = await generate_project_folder(fs, project_dir, data_projects_dir, sub_project_entry.name, sub_project_entry);
            if (!success) {
                console.error(`Failed to generate sub-project folder for ${sub_project_entry}`);
                return false;
            }
        }
    }

    return true;
}

const setup_projects = async (fs: AbstractFileSystem, data_rev: string | null) => {
    // if data_rev is null, try read it from the data repo
    if (!data_rev) {
        try {
            const version_file = fs.absolute("/var/lib/data/version.json");
            if (await fs.exists(version_file)) {
                const version_data = JSON.parse(await fs.read_file(version_file) as string);
                data_rev = version_data.rev;
            } else {
                throw new Error("Version file does not exist.");
            }
        } catch (e) {
            console.error("Failed to read data revision from data repository:");
            console.error(e);
            data_rev = null;
        }
    }

    // if data rev is still null, skip project setup
    if (!data_rev) {
        console.warn("Data repo not synced; skipping project setup.");
        return;
    }

    // create projects directory if it doesn't exist
    const absolute_projects = fs.absolute("~/projects");
    let project_rev = "";
    if (!(await fs.dir_exists(absolute_projects))) {
        await fs.make_dir(absolute_projects);
    } else {
        // read the existing revision from the hidden .rev file
        const version_file = fs.join(absolute_projects, ".rev");
        if (await fs.exists(version_file)) {
            project_rev = await fs.read_file(version_file) as string;
        }
    }

    // if the revisions match, no need to update
    if (project_rev === data_rev) {
        console.log("Projects are already up to date.");
        return;
    }

    // back up existing projects folder
    const possible_backup_dir = fs.absolute(`~/.projects.old_${project_rev}`);
    if (project_rev) {
        await fs.move_dir(absolute_projects, possible_backup_dir);
        await fs.make_dir(absolute_projects);
    }

    try {
        // for each project in the data repo, convert the json to the file structure in the projects folder
        const data_projects_dir = fs.absolute("/var/lib/data/project");
        const project_index_file = fs.join(data_projects_dir, "index.json");

        if (!(await fs.exists(project_index_file))) {
            throw new Error("Project index file does not exist in data repository.");
        }

        const projects = JSON.parse(await fs.read_file(project_index_file) as string);
        if (!Array.isArray(projects)) {
            throw new Error("Project index file is not an array.");
        }

        for (const project_entry of projects) {
            console.log(`Setting up project: ${project_entry}`);

            const project_file = fs.join(data_projects_dir, `${project_entry}.json`);
            if (!(await fs.exists(project_file))) {
                console.warn(`Project file for ${project_entry} does not exist; skipping.`);
                return false;
            }

            const project_data = JSON.parse(await fs.read_file(project_file) as string);

            const success = await generate_project_folder(fs, absolute_projects, data_projects_dir, project_entry, project_data);
            if (!success) {
                // TODO: is it better to still keep partial data or throw an error?
                throw new Error(`Failed to generate project folder for ${project_entry}`);
            }
        }

        // write the new revision to the hidden .rev file
        const version_file = fs.join(absolute_projects, ".rev");
        await fs.write_file(version_file, data_rev, true);

        console.log("Projects set up successfully.");
    } catch (e) {
        console.error("Failed to set up projects:");
        console.error(e);

        // restore backup if exists
        if (await fs.dir_exists(possible_backup_dir)) {
            console.error("Restoring backup...");
            await fs.move_dir(absolute_projects, fs.absolute("~/projects.discard"));
            await fs.move_dir(possible_backup_dir, absolute_projects);
            await fs.delete_dir(fs.absolute("~/projects.discard"), true);
        } else {
            // just delete the projects dir in progress to prevent partial data
            await fs.delete_dir(absolute_projects, true);
        }

        return;
    }
};

const setup_program_icons = async (fs: AbstractFileSystem) => {
    // create icons directory if it doesn't exist
    const absolute_program_icons = fs.absolute("/var/lib/icons");
    if (!(await fs.dir_exists(absolute_program_icons))) {
        await fs.make_dir(absolute_program_icons);
    }

    // download prog_icon/windowed_terminal.svg
    if (!(await fs.exists(fs.join(absolute_program_icons, "windowed_terminal.svg")))) {
        try {
            const content = await fetch_file_with_ttl("/public/prog_icon/windowed_terminal.svg", false);
            if (content) {
                await fs.write_file(fs.join(absolute_program_icons, "windowed_terminal.svg"), content, true);
            }
        } catch (e) {
            console.error("Failed to fetch icon for windowed_terminal:");
            console.error(e);
        }
    }
}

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
export const base_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program> | null) => {
    await setup_tmp(fs);
    await setup_boot(fs);

    if (builtin_programs) {
        await setup_bin(fs, builtin_programs);
    }

    await migrate_rc_profile(fs);
    await setup_program_icons(fs);
};

/**
 * Sets up the content of the portfolio site: the motd, credits, and the projects from the data repository (which needs the network).
 */
export const portfolio_fs_setup = async (fs: AbstractFileSystem) => {
    await setup_motd(fs);
    await setup_credits(fs);

    const latest_rev = await setup_data_repo(fs);
    await setup_projects(fs, latest_rev);
};

/**
 * Sets up the whole system as the site runs it: the base system, then the portfolio content.
 */
export const initial_fs_setup = async (fs: AbstractFileSystem, builtin_programs: Record<string, Program>) => {
    // TODO: parallelise these if they are independent (check first)
    await base_fs_setup(fs, builtin_programs);
    await portfolio_fs_setup(fs);
};
