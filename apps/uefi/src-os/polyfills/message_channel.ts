type MessageListener = (event: {data: unknown}) => void;

class PolyfillMessagePort {
    #other: PolyfillMessagePort | null = null;
    readonly #listeners = new Set<MessageListener>();

    // messages wait here until the port is started
    readonly #queue: unknown[] = [];
    #is_started = false;

    static connect(first: PolyfillMessagePort, second: PolyfillMessagePort) {
        first.#other = second;
        second.#other = first;
    }

    postMessage(data: unknown) {
        if (this.#other) {
            this.#other.#receive(data);
        }
    }

    #receive(data: unknown) {
        this.#queue.push(data);
        this.#schedule_delivery();
    }

    // a microtask rather than a timer, as timers only run once per tick
    #schedule_delivery() {
        if (this.#is_started) {
            queueMicrotask(() => this.#deliver());
        }
    }

    #deliver() {
        for (const data of this.#queue.splice(0)) {
            for (const listener of [...this.#listeners]) {
                listener({data});
            }
        }
    }

    addEventListener(_type: "message", listener: MessageListener) {
        this.#listeners.add(listener);
    }

    removeEventListener(_type: "message", listener: MessageListener) {
        this.#listeners.delete(listener);
    }

    start() {
        this.#is_started = true;
        this.#schedule_delivery();
    }

    // closing either end cuts off both
    close() {
        const other = this.#other;
        this.#other = null;
        this.#queue.length = 0;
        this.#listeners.clear();

        if (other) {
            other.close();
        }
    }
}

class PolyfillMessageChannel {
    readonly port1 = new PolyfillMessagePort();
    readonly port2 = new PolyfillMessagePort();

    constructor() {
        PolyfillMessagePort.connect(this.port1, this.port2);
    }
}

// only what running programs needs, messages are passed by reference instead of copied, and nothing can be transferred
export const polyfill_message_channel = () => {
    Object.defineProperty(globalThis, "MessageChannel", {value: PolyfillMessageChannel, writable: true, configurable: true});
};
