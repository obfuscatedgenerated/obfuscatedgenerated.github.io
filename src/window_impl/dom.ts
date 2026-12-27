import {AbstractWindow, AbstractWindowManager, type ScreenSize, WindowCompositionLayer, WindowEvent} from "@ollieos/kernel/windowing";
import {notify_mirror_change} from "@ollieos/kernel/rpc";

interface LayerZRange {
    min_z: number;
    max_z: number;
}

const LAYERS: Record<WindowCompositionLayer, LayerZRange> = {
    "background": { min_z: 10, max_z: 2048 },
    "normal": { min_z: 2049, max_z: 4096 },
    "top": { min_z: 4097, max_z: 5120 },
    "overlay": { min_z: 5121, max_z: 6145 },
    "administrative": { min_z: 6146, max_z: 8192 }
}

// TODO: dynamic window icons, defaulting to guiprops

export class DOMWindowManager extends AbstractWindowManager {
    #layer_top_z_indices: Record<WindowCompositionLayer, number> = {
        "background": LAYERS["background"].min_z,
        "normal": LAYERS["normal"].min_z,
        "top": LAYERS["top"].min_z,
        "overlay": LAYERS["overlay"].min_z,
        "administrative": LAYERS["administrative"].min_z
    }

    #perform_z_compaction(layer: WindowCompositionLayer) {
        console.log("Performing z-index compaction for layer", layer);

        // collapse gaps in caused by refocus, and reassign the zs of all open windows to the new compacted values
        // easiest approach is to just reassign in order, starting from the min

        const z_range = LAYERS[layer];
        let next_z = z_range.min_z;

        for (const window of this.#window_map.values()) {
            if (window.layer === layer) {
                window.force_z_index(next_z++);
            }
        }

        this.#layer_top_z_indices[layer] = next_z;
    }

    #get_next_z(layer: WindowCompositionLayer): number {
        const z_range = LAYERS[layer];
        const top_z = this.#layer_top_z_indices[layer];

        if (top_z > z_range.max_z) {
            // try to perform compaction first
            this.#perform_z_compaction(layer);

            // check again if we are still over the max after compaction, if so throw error
            if (this.#layer_top_z_indices[layer] > z_range.max_z) {
                throw new Error(`Exceeded maximum number of windows in layer ${layer}`);
            }

            // otherwise, we have successfully compacted and can return the next z
            return this.#layer_top_z_indices[layer]++;
        }

        // if approaching max z, perform compaction to free up space from gaps created by refocusing windows and closing
        if (top_z >= z_range.max_z - 10) {
            this.#perform_z_compaction(layer);
            return this.#layer_top_z_indices[layer]++;
        }

        return this.#layer_top_z_indices[layer]++;
    }

    #window_id_counter = 1;
    readonly #window_map: Map<number, AbstractWindow> = new Map();

    readonly #WindowClass: new (owner_pid: number) => AbstractWindow;

    get_unique_manager_type_name(): string {
        return "DOM";
    }

    get Window() {
        return this.#WindowClass;
    }

    get_all_windows = () => {
        return Array.from(this.#window_map.values());
    }

    get_window_by_id = (id: number) => {
        return this.#window_map.get(id) || null;
    }

    dispose_all() {
        for (const window of this.#window_map.values()) {
            window.dispose();
        }

        this.#window_map.clear();
    }

    get_screen_size(): ScreenSize {
        return {width: window.innerWidth, height: window.innerHeight};
    }

    constructor() {
        super();

        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const manager = this;

        window.addEventListener("resize", () => notify_mirror_change(this));

        // track click events to keep track of active element (inc top bar)
        let active_window_root: HTMLDivElement | null = null;
        document.addEventListener("mousedown", (event) => {
            const target = event.target as HTMLElement;

            const window_root = target.closest(".window") as HTMLDivElement;
            if (window_root) {
                if (active_window_root && active_window_root === window_root) {
                    return;
                } else if (active_window_root) {
                    active_window_root.classList.remove("active");
                }

                window_root.classList.add("active");
                active_window_root = window_root;
            } else {
                if (active_window_root) {
                    active_window_root.classList.remove("active");
                    active_window_root = null;
                }
            }
        });

        class DOMWindow extends AbstractWindow {
            // TODO: appear in an algorithmic location isntead of making all the apps hardcode coords

            private readonly _manager = manager;

            private readonly _window_id: number;

            private readonly _window_root: HTMLDivElement;
            private readonly _window_top_bar: HTMLDivElement;
            private readonly _window_top_bar_title: HTMLSpanElement;
            private readonly _window_top_bar_maximise_button: HTMLButtonElement;

            private readonly _content_host: HTMLDivElement;
            private readonly _shadow_dom: ShadowRoot;

            private readonly _event_listeners: Map<WindowEvent, Array<() => Promise<void>>> = new Map();

            private _title_text = "New Window";

            moveable = true;
            resizable = true;

            private _maximisable = true;
            private _maximised = false;

            private readonly _custom_flags: Set<string> = new Set();

            #layer: WindowCompositionLayer = "normal";

            get layer() {
                return this.#layer;
            }

            get manager() {
                return this._manager;
            }

            constructor(owner_pid: number) {
                super(owner_pid);

                this._window_id = manager.#window_id_counter++;

                // contains the entire window
                this._window_root = document.createElement("div");
                this._window_root.classList.add("window");
                this._window_root.role = "dialog";
                this._window_root.ariaHidden = "true";
                this._window_root.id = `window-${this._window_id}`;
                document.body.appendChild(this._window_root);

                this._window_root.style.zIndex = manager.#get_next_z("normal").toString();
                this._window_root.addEventListener("mousedown", () => this.focus(), { capture: true });
                window.addEventListener("blur", () => this._handle_window_blur());

                // draggable top bar containing title and controls
                this._window_top_bar = document.createElement("div");
                this._window_top_bar.classList.add("window-top-bar");
                this._window_root.appendChild(this._window_top_bar);

                this._window_top_bar_title = document.createElement("span");
                this._window_top_bar_title.classList.add("window-top-bar-title");
                this._window_top_bar_title.innerText = this._title_text;
                this._window_top_bar_title.id = `${this._window_root.id}-title`;
                this._window_top_bar.appendChild(this._window_top_bar_title);
                this._window_root.setAttribute("aria-labelledby", this._window_top_bar_title.id);

                const top_bar_controls = document.createElement("div");
                top_bar_controls.classList.add("window-top-bar-controls");
                top_bar_controls.addEventListener("mousedown", (e) => e.stopPropagation());
                this._window_top_bar.appendChild(top_bar_controls);

                const minimise_button = document.createElement("button");
                minimise_button.title = "Minimise window";
                minimise_button.classList.add("window-button", "window-minimise-button");
                minimise_button.innerText = "−";
                minimise_button.addEventListener("click", () => this.hide());

                this._window_top_bar_maximise_button = document.createElement("button");
                this._window_top_bar_maximise_button.title = "Maximise window";
                this._window_top_bar_maximise_button.classList.add("window-button", "window-maximise-button");
                this._window_top_bar_maximise_button.innerText = "◻";
                this._window_top_bar_maximise_button.addEventListener("click", (ev) => {
                    if (!this.maximisable) {
                        return;
                    }

                    this.maximised = !this.maximised;
                });

                const close_button = document.createElement("button");
                close_button.title = "Close window";
                close_button.classList.add("window-button", "window-close-button");
                close_button.innerText = "×";
                close_button.addEventListener("click", this.close.bind(this));

                top_bar_controls.appendChild(minimise_button);
                top_bar_controls.appendChild(this._window_top_bar_maximise_button);
                top_bar_controls.appendChild(close_button);

                this._window_top_bar.addEventListener("mousedown", (e) => this._start_drag(e));

                // hosts the shadow dom where programs can add their content
                this._content_host = document.createElement("div");
                this._content_host.classList.add("window-content-host");
                this._content_host.setAttribute("tabindex", "-1");

                this._shadow_dom = this._content_host.attachShadow({ mode: "closed" });

                this._window_root.appendChild(this._content_host);

                this._window_root.dataset.layer = this.layer;

                // TODO: resize handles
                // TODO: way to prevent windows existing when the program that created them exits? or is that not needed? theyll have to run background tasks to allow multitasking anyway

                manager.#window_map.set(this._window_id, this);
            }

            get id() {
                return this._window_id;
            }

            dispose() {
                this._window_root.remove();
                manager.#window_map.delete(this._window_id);
            }

            close() {
                this._window_root.classList.add("animating-close");
                this._window_root.ariaHidden = "true";

                this._emit_event("close");

                setTimeout(() => {
                    this.dispose();
                }, 200);
            }

            focus() {
                if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                }

                this._window_root.focus();
                this._activate();
            }

            // brings the window to the front and marks it active, without moving keyboard focus (which may be inside its content, e.g. a frame)
            private _activate() {
                this._window_root.style.zIndex = manager.#get_next_z(this.layer).toString();

                if (active_window_root && active_window_root !== this._window_root) {
                    active_window_root.classList.remove("active");
                }

                this._window_root.classList.add("active");
                active_window_root = this._window_root;

                this._emit_event("focus");
            }

            request_layer(new_layer: WindowCompositionLayer) {
                if (new_layer === this.layer) {
                    return;
                }

                // check space available in new layer
                const z_range = LAYERS[new_layer];
                if (manager.#layer_top_z_indices[new_layer] > z_range.max_z) {
                    throw new Error(`Cannot move window to layer ${new_layer} as it has reached maximum capacity`);
                }

                this.#layer = new_layer;
                this._window_root.style.zIndex = manager.#get_next_z(new_layer).toString();

                this._window_root.dataset.layer = new_layer;
                notify_mirror_change(this);
            }

            force_z_index(new_z: number) {
                this._window_root.style.zIndex = new_z.toString();
            }

            private _handle_window_blur() {
                // TODO: fix for when focus jumps between iframes inside the window, this doesnt fire in that case

                setTimeout(() => {
                    if (document.activeElement === this._content_host) {
                        this._activate();
                    }
                }, 0);
            }

            private async _emit_event(event: WindowEvent) {
                if (!this._event_listeners.has(event)) {
                    return;
                }

                const listeners = this._event_listeners.get(event)!;
                await Promise.all(listeners.map(callback => callback()));
            }

            private _start_drag(start_event: MouseEvent) {
                if (!this.moveable) {
                    return;
                }

                this._content_host.classList.add("dragging");

                start_event.preventDefault();

                this.focus();

                const rect = this._window_root.getBoundingClientRect();
                let offset_x = start_event.clientX - rect.left;
                const offset_y = start_event.clientY - rect.top;

                const mouse_move = (move_event: MouseEvent) => {
                    move_event.preventDefault();

                    if (this._maximised) {
                        // break out of maximised, restoring size but not position
                        this.maximised = false;

                        // adjust offset_x to account for new window size
                        const new_rect = this._window_root.getBoundingClientRect();
                        const width_ratio = offset_x / rect.width;
                        offset_x = new_rect.width * width_ratio;
                    }

                    this._window_root.style.left = `${move_event.clientX - offset_x}px`;
                    this._window_root.style.top = `${move_event.clientY - offset_y}px`;

                    this._emit_event("move");
                    notify_mirror_change(this);
                };

                const mouse_up = (up_event: MouseEvent) => {
                    document.removeEventListener("mousemove", mouse_move);
                    document.removeEventListener("mouseup", mouse_up);

                    this._content_host.classList.remove("dragging");

                    if (!this._maximised) {
                        // if the mouse is at the top of the screen, maximise the window
                        if (up_event.clientY <= 0 && this._maximisable) {
                            this.maximised = true;
                        }
                    }

                    // TODO: right and left side snapping to half the screen

                    // if the rect is out of the top when released, snap it back in
                    if (this._window_root.getBoundingClientRect().top < 0) {
                        this._window_root.style.top = "0px";
                        notify_mirror_change(this);
                    }
                };

                document.addEventListener("mousemove", mouse_move);
                document.addEventListener("mouseup", mouse_up);
            }

            add_event_listener(event: WindowEvent, callback: () => Promise<void>) {
                if (!this._event_listeners.has(event)) {
                    this._event_listeners.set(event, []);
                }

                this._event_listeners.get(event)!.push(callback);
            }

            remove_event_listener(event: WindowEvent, callback: () => Promise<void>) {
                if (!this._event_listeners.has(event)) {
                    return;
                }

                const listeners = this._event_listeners.get(event)!;
                const index = listeners.indexOf(callback);
                if (index !== -1) {
                    listeners.splice(index, 1);
                }
            }

            get title() {
                return this._title_text;
            }

            set title(new_title: string) {
                this._window_top_bar_title.innerText = new_title;
                this._title_text = new_title;

                notify_mirror_change(this);
                this._emit_event("rename");
            }

            get width() {
                return this._window_root.style.width;
            }

            set width(css_width: string) {
                this._window_root.style.width = css_width;
                notify_mirror_change(this);
            }

            get height() {
                return this._window_root.style.height;
            }

            set height(css_height: string) {
                this._window_root.style.height = css_height;
                notify_mirror_change(this);
            }

            get maximisable() {
                return this._maximisable;
            }

            set maximisable(value: boolean) {
                this._maximisable = value;
                this._window_top_bar_maximise_button.disabled = !value;
                notify_mirror_change(this);
            }

            get maximised() {
                return this._maximised;
            }

            set maximised(value: boolean) {
                this._maximised = value;
                this._window_root.classList.toggle("maximised", value);

                if (value) {
                    this._window_top_bar_maximise_button.innerText = "🗗";
                    this._window_top_bar_maximise_button.title = "Restore window";

                    this._emit_event("maximise");
                } else {
                    this._window_top_bar_maximise_button.innerText = "◻";
                    this._window_top_bar_maximise_button.title = "Maximise window";

                    this._emit_event("restore");
                }

                notify_mirror_change(this);
            }

            get x() {
                return this._window_root.style.left;
            }

            set x(css_pos: string | number) {
                if (typeof css_pos === "number") {
                    css_pos = `${css_pos}px`;
                }

                this._window_root.style.left = css_pos;
                notify_mirror_change(this);
            }

            get y() {
                return this._window_root.style.top;
            }

            set y(css_pos: string | number) {
                if (typeof css_pos === "number") {
                    css_pos = `${css_pos}px`;
                }

                this._window_root.style.top = css_pos;
                notify_mirror_change(this);
            }

            center() {
                this.x = `calc(calc(100vw - ${this.width}) / 2)`;
                this.y = `calc(calc(100vh - ${this.height}) / 2)`;
            }

            get dom() {
                return this._shadow_dom;
            }

            show() {
                this._window_root.classList.remove("animating-out");
                this._window_root.classList.add("visible", "animating-in");
                this._window_root.ariaHidden = "false";

                setTimeout(() => {
                    this._window_root.classList.remove("animating-in");
                }, 200);

                this.focus();

                this._emit_event("show");
                notify_mirror_change(this);
            }

            hide() {
                this._window_root.classList.remove("animating-in");
                this._window_root.classList.add("animating-out");
                this._window_root.ariaHidden = "true";

                setTimeout(() => {
                    this._window_root.classList.remove("visible", "animating-out");
                }, 200);

                this._emit_event("hide");
                notify_mirror_change(this);
            }

            toggle() {
                if (this.visible) {
                    this.hide();
                } else {
                    this.show();
                }
            }

            get visible() {
                return this._window_root.classList.contains("visible");
            }

            set visible(is_visible: boolean) {
                if (is_visible) {
                    this.show();
                } else {
                    this.hide();
                }
            }

            get_custom_flag(flag: string) {
                return this._custom_flags.has(flag);
            }

            set_custom_flag(flag: string, value: boolean) {
                if (value) {
                    this._custom_flags.add(flag);
                } else {
                    this._custom_flags.delete(flag);
                }

                switch (flag) {
                    case "transparent":
                        if (value) {
                            this._content_host.classList.add("transparent");
                        } else {
                            this._content_host.classList.remove("transparent");
                        }
                        break;
                    case "no-top-bar":
                        if (value) {
                            this._window_top_bar.classList.add("hidden");
                        } else {
                            this._window_top_bar.classList.remove("hidden");
                        }
                        break;
                    case "no-inactive-fade":
                        if (value) {
                            this._window_root.classList.add("no-inactive-fade");
                        } else {
                            this._window_root.classList.remove("no-inactive-fade");
                        }
                        break;
                }
            }

            wait_for_event(event: WindowEvent): Promise<void> {
                return new Promise((resolve) => {
                    const callback = async () => {
                        this.remove_event_listener(event, callback);
                        resolve();
                    };

                    this.add_event_listener(event, callback);
                });
            }
        }

        this.#WindowClass = DOMWindow;
    }
}
