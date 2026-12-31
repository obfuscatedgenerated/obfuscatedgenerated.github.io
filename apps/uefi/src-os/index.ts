import {apply_polyfills, run_timers} from "./polyfills";

apply_polyfills();

efi.print("Wait...\r\n");
setTimeout(() => {
    efi.print("Hello from setTimeout!");
}, 3000);

efi.on_tick(() => {
    run_timers();
});
