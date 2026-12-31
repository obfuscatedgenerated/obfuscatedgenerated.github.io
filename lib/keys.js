import "./chunk-77J4NURK.js";

// packages/lib/src/keys.ts
var KEYS = {
  up: "\x1B[A",
  down: "\x1B[B",
  right: "\x1B[C",
  left: "\x1B[D",
  home: "\x1B[H",
  end: "\x1B[F",
  page_up: "\x1B[5~",
  page_down: "\x1B[6~",
  delete: "\x1B[3~",
  escape: "\x1B",
  enter: "\r",
  tab: "	",
  backspace: "\x7F",
  f1: "\x1BOP",
  f2: "\x1BOQ",
  f3: "\x1BOR",
  f4: "\x1BOS",
  f5: "\x1B[15~",
  f6: "\x1B[17~",
  f7: "\x1B[18~",
  f8: "\x1B[19~",
  f9: "\x1B[20~",
  f10: "\x1B[21~",
  f11: "\x1B[23~",
  f12: "\x1B[24~",
  ctrl_a: "",
  ctrl_c: "",
  ctrl_e: "",
  ctrl_k: "\v",
  ctrl_s: "",
  ctrl_u: "",
  ctrl_w: "",
  ctrl_d: "",
  ctrl_l: "\f",
  ctrl_backspace: "\b",
  ctrl_delete: "\x1B[3;5~",
  ctrl_left: "\x1B[1;5D",
  ctrl_right: "\x1B[1;5C",
  // macs send alt+b and alt+f for alt+left and alt+right
  alt_b: "\x1Bb",
  alt_d: "\x1Bd",
  alt_f: "\x1Bf",
  alt_backspace: "\x1B\x7F"
};
var ALIASES = /* @__PURE__ */ new Map([
  ["\x1BOA", KEYS.up],
  ["\x1BOB", KEYS.down],
  ["\x1BOC", KEYS.right],
  ["\x1BOD", KEYS.left],
  ["\x1BOH", KEYS.home],
  ["\x1B[1~", KEYS.home],
  ["\x1B[7~", KEYS.home],
  ["\x1BOF", KEYS.end],
  ["\x1B[4~", KEYS.end],
  ["\x1B[8~", KEYS.end],
  ["\n", KEYS.enter],
  ["\r\n", KEYS.enter],
  ["\x1B[11~", KEYS.f1],
  ["\x1B[12~", KEYS.f2],
  ["\x1B[13~", KEYS.f3],
  ["\x1B[14~", KEYS.f4]
]);
var normalise_key = (key) => ALIASES.get(key) ?? key;
var split_keys = (text) => (
  // a special key is escape followed by [ and its parameters, by O and a letter, or by the key held with alt
  // eslint-disable-next-line no-control-regex
  text.match(/\x1b\[[0-9;]*[A-Za-z~]|\x1bO[A-Z]|\x1b[a-z\x7f]|[^]/g) ?? []
);
var NAMED_KEY_CODES = /* @__PURE__ */ new Map([
  [KEYS.enter, "Enter"],
  [KEYS.backspace, "Backspace"],
  [KEYS.delete, "Delete"],
  [KEYS.home, "Home"],
  [KEYS.end, "End"],
  [KEYS.up, "ArrowUp"],
  [KEYS.down, "ArrowDown"],
  [KEYS.left, "ArrowLeft"],
  [KEYS.right, "ArrowRight"],
  [" ", "Space"],
  ["	", "Tab"],
  ["\x1B", "Escape"]
]);
var get_key_code = (key) => {
  const named_code = NAMED_KEY_CODES.get(key);
  if (named_code) {
    return named_code;
  }
  if (/^[0-9]$/.test(key)) {
    return `Digit${key}`;
  }
  const is_ctrl_letter = key.length === 1 && key >= "" && key <= "";
  const letter = is_ctrl_letter ? String.fromCharCode(key.charCodeAt(0) + 64) : key.toUpperCase();
  return /^[A-Z]$/.test(letter) ? `Key${letter}` : "";
};
export {
  KEYS,
  get_key_code,
  normalise_key,
  split_keys
};
