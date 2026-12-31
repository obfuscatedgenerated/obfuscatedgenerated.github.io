import {polyfill_timers} from "./timers";
import {polyfill_text_encoding} from "./text_encoding";

export const apply_polyfills = () => {
    polyfill_timers();
    polyfill_text_encoding();
};

export {run_timers} from "./timers";
