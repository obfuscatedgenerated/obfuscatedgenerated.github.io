import type {AbstractFileSystem} from "@ollieos/kernel/filesystem";

const setup_services = async (fs: AbstractFileSystem) => {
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
};

const setup_program_icons = async (fs: AbstractFileSystem) => {
    // create icons directory if it doesn't exist
    const absolute_program_icons = fs.absolute("/var/lib/icons");
    if (!(await fs.dir_exists(absolute_program_icons))) {
        await fs.make_dir(absolute_program_icons);
    }

    // download prog_icon/windowed_terminal.svg
    const absolute_terminal_icon = fs.join(absolute_program_icons, "windowed_terminal.svg");
    if (!(await fs.exists(absolute_terminal_icon))) {
        try {
            const response = await fetch("/public/prog_icon/windowed_terminal.svg");
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const content = new Uint8Array(await response.arrayBuffer());
            await fs.write_file(absolute_terminal_icon, content, true);
        } catch (e) {
            console.error("Failed to fetch icon for windowed_terminal:");
            console.error(e);
        }
    }
};

/**
 * Sets up the files the standard programs use: their services, the finger plan, and program icons. Run it after core_fs_setup.
 */
export const standard_fs_setup = async (fs: AbstractFileSystem) => {
    await setup_services(fs);
    await setup_program_icons(fs);
};
