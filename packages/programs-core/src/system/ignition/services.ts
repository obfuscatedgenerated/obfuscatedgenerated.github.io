import type {Kernel, SpawnResult} from "../../../../../src/kernel";
import type {ProcessContext} from "../../../../../src/kernel/processes";

const SERVICES_DIR = "/etc/services/";
const PRIVILEGED_SERVICES_DIR = "/etc/services/privileged/";

// enables services with auto_start: false (applies to startup only, overrides disable file)
const ENABLE_FILE = "/etc/enable_services";

// forcibly disables services with auto_start: true (applies to startup only)
const DISABLE_FILE = "/etc/disable_services";

interface ServiceRestartPolicyBase {
    on: "failure" | "always" | "never";
}

interface ServiceRestartPolicyWithRules extends ServiceRestartPolicyBase {
    on: "failure" | "always";
    max_retries?: number;
    delay_ms?: number;
}

type ServiceRestartPolicy = ServiceRestartPolicyBase | ServiceRestartPolicyWithRules;

interface ServiceFile {
    name?: string;
    dependencies?: string[];
    exec: string;
    args?: string[];
    oneshot?: boolean;
    restart?: ServiceRestartPolicy;
    auto_start?: boolean;
}

// TODO: support oneshot
// TODO: do something with name
// TODO: do something with max_retries

interface ServiceFileWithExtra extends ServiceFile {
    id: string;
    privileged: boolean;
}

const CLEAN_EXIT_CODES = new Set([0, 143]); // 0 = success, 143 = SIGTERM

interface ServiceStatusBase {
    state: "running" | "stopped" | "failed";
}

interface ServiceStatusNotRunning extends ServiceStatusBase {
    state: "stopped" | "failed";
}

interface ServiceStatusRunning extends ServiceStatusBase {
    state: "running";
    pid: number;
}

// TODO: store stop code for failed services
// TODO: store start time for running services

export type ServiceStatus = ServiceStatusRunning | ServiceStatusNotRunning;

export class ServiceManager {
    readonly #kernel: Kernel;
    readonly #process: ProcessContext;

    readonly #service_files: Map<string, ServiceFileWithExtra> = new Map();
    readonly #running_services: Map<string, SpawnResult> = new Map(); // service ID to spawn result
    readonly #should_be_running_services: Set<string> = new Set();
    readonly #failed_services: Set<string> = new Set();

    constructor(kernel: Kernel, process: ProcessContext) {
        this.#kernel = kernel;
        this.#process = process;
    }

    async load_service_files() {
        const fs = this.#kernel.get_fs();

        if (!await fs.exists(SERVICES_DIR)) {
            console.warn(`Services directory ${SERVICES_DIR} does not exist. Skipping service loading.`);
            return;
        }

        const service_files = await fs.list_dir(SERVICES_DIR);

        // TODO: DRY

        let privileged_service_files: string[] | null = null;
        if(await fs.exists(PRIVILEGED_SERVICES_DIR)) {
            privileged_service_files = await fs.list_dir(PRIVILEGED_SERVICES_DIR);

            for (const file_name of privileged_service_files) {
                if (file_name.endsWith(".service.json")) {
                    const file_path = fs.join(PRIVILEGED_SERVICES_DIR, file_name);
                    const file_content = await fs.read_file(file_path) as string;

                    try {
                        const service_data = JSON.parse(file_content) as ServiceFile;
                        const service_id = file_name.substring(0, file_name.length - ".service.json".length);

                        // TODO: validate service_data here

                        const service: ServiceFileWithExtra = {
                            id: service_id,
                            ...service_data,
                            privileged: true
                        };

                        // add or update service file
                        this.#service_files.set(service_id, service);
                    } catch (e) {
                        console.error(`Failed to parse service file ${file_name}:`, e);
                    }
                }
            }
        }

        // load each service file
        for (const file_name of service_files) {
            if (file_name.endsWith(".service.json")) {
                const file_path = fs.join(SERVICES_DIR, file_name);
                const file_content = await fs.read_file(file_path) as string;

                try {
                    const service_data = JSON.parse(file_content) as ServiceFile;
                    const service_id = file_name.substring(0, file_name.length - ".service.json".length);

                    if ("privileged" in service_data) {
                        // dont let them try to bypass it by putting privileged in the service file
                        delete service_data.privileged;
                    }

                    // TODO: validate service_data here

                    const service: ServiceFileWithExtra = {
                        id: service_id,
                        ...service_data,
                        privileged: false
                    };

                    // add or update service file
                    this.#service_files.set(service_id, service);
                } catch (e) {
                    console.error(`Failed to parse service file ${file_name}:`, e);
                }
            }
        }

        // remove any services that no longer exist
        for (const existing_service_id of this.#service_files.keys()) {
            if (!service_files.includes(existing_service_id + ".service.json") && !(privileged_service_files && privileged_service_files.includes(existing_service_id + ".service.json"))) {
                this.#service_files.delete(existing_service_id);
            }
        }
    }

    #calculate_service_start_order(service_ids: Iterable<string> = this.#service_files.keys()): string[] {
        const visited: Set<string> = new Set();
        const temp_mark: Set<string> = new Set();
        const result: string[] = [];

        // TODO: should privileged have priority?

        const visit = (service_id: string) => {
            if (visited.has(service_id)) {
                return;
            }
            if (temp_mark.has(service_id)) {
                throw new Error(`Circular dependency detected involving service: ${service_id}`);
            }

            temp_mark.add(service_id);

            const service = this.#service_files.get(service_id);
            if (service && service.dependencies) {
                for (const dep of service.dependencies) {
                    visit(dep);
                }
            }

            temp_mark.delete(service_id);
            visited.add(service_id);
            result.push(service_id);
        };

        for (const service_id of service_ids) {
            visit(service_id);
        }

        return result;
    }

    async start_initial_services() {
        // read enable and disable file
        const fs = this.#kernel.get_fs();

        const enabled_services = new Set<string>();
        const disabled_services = new Set<string>();

        // TODO: dry

        if (await fs.exists(ENABLE_FILE)) {
            const enable_content = await fs.read_file(ENABLE_FILE) as string;

            for (const line of enable_content.split("\n")) {
                const trimmed = line.trim();

                // ignore empty lines and comments
                if (trimmed && !trimmed.startsWith("#")) {
                    // check service id exists before adding to enabled services
                    if (!this.#service_files.has(trimmed)) {
                        console.warn(`Service ${trimmed} in ${ENABLE_FILE} does not exist. Ignoring.`);
                        continue;
                    }

                    enabled_services.add(trimmed);
                }
            }
        }

        if (await fs.exists(DISABLE_FILE)) {
            const disable_content = await fs.read_file(DISABLE_FILE) as string;

            for (const line of disable_content.split("\n")) {
                const trimmed = line.trim();

                // ignore empty lines and comments
                if (trimmed && !trimmed.startsWith("#")) {
                    // check service id exists before adding to disabled services
                    if (!this.#service_files.has(trimmed)) {
                        console.warn(`Service ${trimmed} in ${DISABLE_FILE} does not exist. Ignoring.`);
                        continue;
                    }

                    disabled_services.add(trimmed);
                }
            }
        }

        // collect autostart services
        for (const [service_id, service] of this.#service_files.entries()) {
            // if the service is forcibly disabled, skip it
            if (disabled_services.has(service_id)) {
                continue;
            }

            if (service.auto_start) {
                enabled_services.add(service_id);
            }
        }

        // calc start order for enabled services and their dependencies, then start them in that order
        const start_order = this.#calculate_service_start_order(enabled_services);
        for (const service_id of start_order) {
            this.start_service(service_id);
        }
    }

    async start_service(service_id: string) {
        // TODO: check dependencies are running, start them if not (be careful of circular deps, could use calculate_service_start_order for this with a subset of 1)

        if (this.#running_services.has(service_id)) {
            return [false, `Service ${service_id} is already running.`];
        }

        const service = this.#service_files.get(service_id);
        if (!service) {
            return [false, `Service ${service_id} not found.`];
        }

        // mark service as should be running, so exit handlers know to restart it
        this.#should_be_running_services.add(service_id);

        let spawn_result: SpawnResult;
        try {
            spawn_result = await this.#kernel.spawn(this.#process, service.exec, service.args || [], undefined, service.privileged);
        } catch (e) {
            console.error(`Failed to start service ${service_id}:`, e);
            return [false, `Error starting service ${service_id}.`];
        }

        this.#running_services.set(service_id, spawn_result);
        this.#failed_services.delete(service_id);

        const { process, completion } = spawn_result;

        // mark process as detached
        process.detach(true);

        // check for errors
        completion.catch((e) => {
            console.error(`Service ${service_id} encountered an error:`, e);
            this.#running_services.delete(service_id);
            this.#failed_services.add(service_id);
            this.#handle_service_exit(service_id, -1);
        });

        // handle normal exit
        process.add_exit_listener((exit_code) => {
            this.#running_services.delete(service_id);
            this.#handle_service_exit(service_id, exit_code);
        });

        return [true, `Service ${service_id} started successfully.`];
    }

    stop_service(service_id: string) {
        if (!this.#running_services.has(service_id)) {
            return [false, `Service ${service_id} is not running.`];
        }

        const spawn_result = this.#running_services.get(service_id);
        if (!spawn_result) {
            return [false, `Service ${service_id} process not found.`];
        }

        const { process } = spawn_result;

        // mark service as should not be running
        this.#should_be_running_services.delete(service_id);

        // send SIGTERM
        process.kill(143);

        // removal from running services will be handled in exit listener
        return [true, `Service ${service_id} stopped successfully.`];
    }

    async restart_service(service_id: string) {
        const [stop_success, stop_msg] = this.stop_service(service_id);

        if (!stop_success) {
            return [false, stop_msg];
        }

        const [start_success, start_msg] = await this.start_service(service_id); // TODO: will this conflict with the exit listener?
        if (!start_success) {
            return [false, start_msg];
        }

        return [true, `Service ${service_id} restarted successfully.`];
    }

    get_service_status(service_id: string): ServiceStatus | null {
        if (!this.#service_files.has(service_id)) {
            return null;
        }

        if (this.#running_services.has(service_id)) {
            const spawn_result = this.#running_services.get(service_id);
            if (spawn_result) {
                return {
                    state: "running",
                    pid: spawn_result.process.pid
                };
            }
        } else {
            if (this.#failed_services.has(service_id)) {
                return {
                    state: "failed"
                };
            } else {
                return {
                    state: "stopped"
                };
            }
        }

        return null;
    }

    #handle_service_exit(service_id: string, exit_code: number) {
        console.warn(`Service ${service_id} exited with code ${exit_code}.`);

        if (!this.#should_be_running_services.has(service_id)) {
            return;
        }

        const service = this.#service_files.get(service_id);
        if (!service) {
            return;
        }

        const restart_policy = service.restart;
        if (!restart_policy || restart_policy.on === "never") {
            return;
        }

        if (restart_policy.on === "always" || (restart_policy.on === "failure" && !CLEAN_EXIT_CODES.has(exit_code))) {
            console.log(`Restarting service ${service_id} as per restart policy.`);

            let delay_ms = 0;
            if ("delay_ms" in restart_policy && restart_policy.delay_ms) {
                delay_ms = restart_policy.delay_ms;
            }

            setTimeout(() => {
                this.start_service(service_id);
            }, delay_ms);
        }
    }
}
