import type {Program} from "@ollieos/kernel/types";
import type {ConnectedTTY, TerminalDriver} from "@ollieos/kernel/term_ctl";
import type {UserspaceClientSocket} from "@ollieos/kernel/network";

class TelnetTerminalDriver implements TerminalDriver {
    readonly #socket: UserspaceClientSocket;
    #tty: ConnectedTTY | null = null;

    constructor(socket: UserspaceClientSocket) {
        this.#socket = socket;
    }

    on_connect(tty: ConnectedTTY) {
        this.#tty = tty;
        this.#socket.add_event_listener("data", this.#on_socket_data);
    }

    async write(text: string) {
        await this.#socket.send(text);
    }

    dispose() {
        this.#tty = null;
        this.#socket.remove_event_listener("data", this.#on_socket_data);
        this.#socket.close();
    }

    #on_socket_data = (dat: Uint8Array) => {
        // parse telnet commands and filter them out
        const filtered_data = new Uint8Array(dat.length);
        let j = 0;
        for (let i = 0; i < dat.length; i++) {
            // interpret as command (IAC)
            if (dat[i] === 0xFF) {
                const command = dat[i + 1];

                // subnegotiation (SB)
                if (command === 0xFA) {
                    const option = dat[i + 2];

                    // negotiate about window size (NAWS)
                    if (option === 0x1F) {
                        const cols = (dat[i + 3] << 8) | dat[i + 4];
                        const rows = (dat[i + 5] << 8) | dat[i + 6];

                        this.#tty?.resize(cols, rows);
                    }

                    // consume until subnegotiation end (SE)
                    while (i < dat.length) {
                        if (dat[i] === 0xFF && dat[i + 1] === 0xF0) {
                            i += 1;
                            break;
                        }
                        i++;
                    }
                } else if (command === 0xFF) {
                    // escaped iac, the actual data is 0xFF
                    filtered_data[j++] = 0xFF;
                    i++;
                } else {
                    // skip standard 3 byte commands (not implemented)
                    i += 2;
                }
            } else {
                filtered_data[j++] = dat[i];
            }
        }

        this.#tty?.receive(new TextDecoder().decode(filtered_data.slice(0, j)));
    }
}

export default {
    name: "telnetd",
    description: "Telnet service",
    usage_suffix: "",
    space: "kernel",
    reason: "Telnet service: to create a virtual terminal for each session.",
    arg_descriptions: {},
    compat: "3.0.0",
    hide_from_help: true,
    completion: async () => [],
    main: async (data) => {
        // extract from data to make code less verbose
        const { term, process, kernel, sdk } = data;

        if (!kernel.privileged) {
            term.writeln(`${term.ansi.PREFABS.error}This program must be run with elevated privileges.${term.ansi.STYLE.reset_all}`);
            return 1;
        }

        if (!kernel.has_network_manager()) {
            term.writeln(`${term.ansi.PREFABS.error}No network manager found. This program requires a network manager to function.${term.ansi.STYLE.reset_all}`);
            return 1;
        }

        const start_server = async () => {
            const server = await process.network_listen(2323);
            server.add_event_listener("connection", async (socket) => {
                const session_term = new sdk.TTY();
                session_term.connect(new TelnetTerminalDriver(socket));

                await socket.send(new Uint8Array([
                    // i will echo
                    255, 251, 1,

                    // suppress go ahead
                    255, 251, 3,

                    // dont linemode
                    255, 252, 34,

                    // do naws
                    255, 253, 31
                ]));

                await socket.send("\r\nWelcome to the OllieOS Telnet service!\r\n\r\n");

                // spawn ash shell running with our virtual terminal
                try {
                    const spawn_result = await kernel.spawn(
                        process,
                        "ash",
                        ["--login"],
                        // TODO: should prob change this to object args but will be annoying to change
                        undefined,
                        false,
                        session_term
                    );

                    spawn_result.process.kill(await spawn_result.completion);
                } catch (e) {
                    session_term.writeln(`${session_term.ansi.PREFABS.error}Failed to spawn shell: ${e.message}${session_term.ansi.STYLE.reset_all}`);
                } finally {
                    session_term.dispose();
                }
            });
        };

        const net_manager = kernel.get_network_manager()!;

        // start immediately if network already up
        if (await net_manager.is_up()) {
            await start_server();
        }

        // react to networking coming up (initially or after a later failure)
        process.network_add_manager_listener("state_change", (is_up) => {
            if (is_up) {
                start_server();
            }
        });

        process.detach();
        return 0;
    }
} satisfies Program;
