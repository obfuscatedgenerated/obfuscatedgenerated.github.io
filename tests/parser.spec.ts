import {expect, test} from "@playwright/test";

import {KEYS, normalise_key, split_keys} from "../src/lib/keys";
import {parse_line} from "../src/programs/core/ash/parser";

const ARGS: [line: string, command: string, args: string[]][] = [
    ["ls", "ls", []],
    ["ls -a docs", "ls", ["-a", "docs"]],
    ["  ls   docs  ", "ls", ["docs"]],
    ["cat 'my file.txt' b", "cat", ["my file.txt", "b"]],
    ["cat \"my file.txt\"", "cat", ["my file.txt"]],
    ["echo ''", "echo", [""]],
];

for (const [line, command, args] of ARGS) {
    test(`parses ${line}`, () => {
        expect(parse_line(line)).toMatchObject({type: "command", command, args, run_in_bg: false});
    });
}

test("parses the other kinds of line", () => {
    expect(parse_line("")).toBeNull();
    expect(parse_line("# comment")).toBeNull();
    expect(parse_line("name=ollie")).toMatchObject({type: "var", var_name: "name", var_value: "ollie"});
    expect(parse_line("sleep 5 &")).toMatchObject({command: "sleep", args: ["5"], run_in_bg: true});
});

test("splits text into keys", () => {
    expect(split_keys("a\x1b[1~b\x1b[1;5D\x1bOP\x1b")).toEqual(["a", "\x1b[1~", "b", KEYS.ctrl_left, KEYS.f1, KEYS.escape]);
});

test("normalises keys", () => {
    expect(["\x1b[H", "\x1bOH", "\x1b[1~", "\x1b[7~"].map(normalise_key)).toEqual(Array(4).fill(KEYS.home));
    expect(normalise_key("a")).toBe("a");
});
