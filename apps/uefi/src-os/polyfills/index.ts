import {polyfill_timers} from "./timers";
import {polyfill_text_encoding} from "./text_encoding";
import {set_source_loader} from "@ollieos/lib/module_source";
import {polyfill_message_channel} from "./message_channel";

export const apply_polyfills = () => {
    // polyfill module loading using native api
    set_source_loader(async (source, source_url) => {
        const {evaluated, exports} = native.load_module(source, source_url);
        await evaluated;
        return exports;
    });

    polyfill_timers();
    polyfill_text_encoding();
    polyfill_message_channel();

    // polyfill performance.memory using efi.get_memory()
    Object.defineProperty(performance, "memory", {
        get: () => {
            const {used, free} = efi.get_memory();
            return {usedJSHeapSize: used, jsHeapSizeLimit: used + free};
        },
    });
};

export {run_timers} from "./timers";
