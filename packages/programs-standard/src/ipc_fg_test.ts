import type { Program } from "@ollieos/kernel/types";

export default {
    name: "ipc_fg_test",
    description: "",
    usage_suffix: "",
    arg_descriptions: {},
    hide_from_help: true,
    compat: "3.0.0",
    completion: async () => [],
    main: async (data) => {
        // extract from data to make code less verbose
        const { kernel, term } = data;

        const ipc = kernel.get_ipc();
        const channel = await ipc.create_channel("ipc_bg_test");
        
        if (!channel) {
            term.writeln("Failed to create IPC channel to service 'ipc_bg_test'.");
            return 1;
        }

        ipc.channel_send(channel, { message: "Hello from ipc_fg_test!" });

        return 0;
    }
} satisfies Program;