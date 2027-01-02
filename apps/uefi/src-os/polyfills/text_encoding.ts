const REPLACEMENT = 0xfffd;

class TextEncoder {
    readonly encoding = "utf-8";

    encode(text = ""): Uint8Array<ArrayBuffer> {
        // a utf-16 unit never needs more than 3 bytes
        const bytes = new Uint8Array(text.length * 3);
        let length = 0;

        for (const character of text) {
            let code = character.codePointAt(0)!;

            // half of a surrogate pair by itself
            if (code >= 0xd800 && code <= 0xdfff) {
                code = REPLACEMENT;
            }

            if (code < 0x80) {
                bytes[length++] = code;
            } else if (code < 0x800) {
                bytes[length++] = 0xc0 | (code >> 6);
                bytes[length++] = 0x80 | (code & 0x3f);
            } else if (code < 0x10000) {
                bytes[length++] = 0xe0 | (code >> 12);
                bytes[length++] = 0x80 | ((code >> 6) & 0x3f);
                bytes[length++] = 0x80 | (code & 0x3f);
            } else {
                bytes[length++] = 0xf0 | (code >> 18);
                bytes[length++] = 0x80 | ((code >> 12) & 0x3f);
                bytes[length++] = 0x80 | ((code >> 6) & 0x3f);
                bytes[length++] = 0x80 | (code & 0x3f);
            }
        }

        return bytes.slice(0, length);
    }
}

class TextDecoder {
    readonly encoding = "utf-8";

    // the character being put together, which can carry over to the next call
    #code = 0;
    #remaining = 0;
    #lowest = 0x80;
    #highest = 0xbf;
    #at_start = true;

    constructor(label = "utf-8") {
        if (!/^utf-?8$/i.test(label.trim())) {
            throw new RangeError(`Unsupported encoding: ${label}`);
        }
    }

    #reset_character() {
        this.#code = 0;
        this.#remaining = 0;
        this.#lowest = 0x80;
        this.#highest = 0xbf;
    }

    #start_character(byte: number): number | null {
        if (byte < 0x80) {
            return byte;
        }

        if (byte >= 0xc2 && byte <= 0xdf) {
            this.#remaining = 1;
            this.#code = byte & 0x1f;
        } else if (byte >= 0xe0 && byte <= 0xef) {
            // these limits rule out overlong characters and surrogates
            this.#lowest = byte === 0xe0 ? 0xa0 : 0x80;
            this.#highest = byte === 0xed ? 0x9f : 0xbf;
            this.#remaining = 2;
            this.#code = byte & 0x0f;
        } else if (byte >= 0xf0 && byte <= 0xf4) {
            this.#lowest = byte === 0xf0 ? 0x90 : 0x80;
            this.#highest = byte === 0xf4 ? 0x8f : 0xbf;
            this.#remaining = 3;
            this.#code = byte & 0x07;
        } else {
            return REPLACEMENT;
        }

        return null;
    }

    decode(input?: ArrayBuffer | ArrayBufferView, options?: {stream?: boolean}): string {
        let bytes: Uint8Array;

        if (input === undefined) {
            bytes = new Uint8Array(0);
        } else if (ArrayBuffer.isView(input)) {
            bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
        } else {
            bytes = new Uint8Array(input);
        }

        // use native code for decoding as much faster, but it can't carry a cut off character over to the next call
        if (!options?.stream && this.#remaining === 0) {
            const decoded = bytes.length > 0 ? native.decode_utf8(bytes) : "";
            const has_mark = this.#at_start && decoded.startsWith("\ufeff");

            this.#at_start = true;
            return has_mark ? decoded.slice(1) : decoded;
        }

        let text = "";

        const add = (code: number) => {
            // a byte order mark at the very start isn't part of the text
            if (!this.#at_start || code !== 0xfeff) {
                text += String.fromCodePoint(code);
            }

            this.#at_start = false;
        };

        for (const byte of bytes) {
            if (this.#remaining > 0) {
                if (byte >= this.#lowest && byte <= this.#highest) {
                    this.#lowest = 0x80;
                    this.#highest = 0xbf;
                    this.#code = (this.#code << 6) | (byte & 0x3f);
                    this.#remaining--;

                    if (this.#remaining === 0) {
                        add(this.#code);
                        this.#reset_character();
                    }

                    continue;
                }

                // it was cut short, and this byte starts the next one
                add(REPLACEMENT);
                this.#reset_character();
            }

            const code = this.#start_character(byte);

            if (code !== null) {
                add(code);
            }
        }

        if (!options?.stream) {
            if (this.#remaining > 0) {
                add(REPLACEMENT);
            }

            this.#reset_character();
            this.#at_start = true;
        }

        return text;
    }
}

export const polyfill_text_encoding = () => {
    Object.assign(globalThis, {
        TextEncoder,
        TextDecoder,
    });
};
