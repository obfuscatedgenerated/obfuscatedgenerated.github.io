import {apply_polyfills, run_timers} from "./polyfills";
apply_polyfills();

import {boot_os} from "./os_loader";
import {dispatch_key, dispatch_resize} from "./term_impl/efi";

let current_rows = 0;
let current_cols = 0;

efi.on_tick(() => {
    run_timers();

    const key = efi.read_key();
    if (key) {
        dispatch_key(key);
    }

    const size = efi.get_size();
    if (size.x !== current_cols || size.y !== current_rows) {
        current_cols = size.x;
        current_rows = size.y;

        dispatch_resize(current_cols - 1, current_rows);
    }
});

boot_os();
