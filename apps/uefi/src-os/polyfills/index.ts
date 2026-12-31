import {polyfill_timers} from "./timers";
import {polyfill_text_encoding} from "./text_encoding";

export const apply_polyfills = () => {
    polyfill_timers();
    polyfill_text_encoding();

    // polyfill performance.memory using efi.get_memory()
    Object.defineProperty(performance, "memory", {
        get: () => {
            const {used, free} = efi.get_memory();
            return {usedJSHeapSize: used, jsHeapSizeLimit: used + free};
        },
    });
};

export {run_timers} from "./timers";
