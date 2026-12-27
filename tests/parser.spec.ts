import {expect, test} from "@playwright/test";

import {split_args} from "@ollieos/lib/args";
import {KEYS, normalise_key, split_keys} from "@ollieos/lib/keys";
import {parse_line} from "../packages/programs-core/src/ash/parser";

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

const FLAGS = {
    force: ["-f", "--force"],
    recursive: "-r",
    recursive_only: "-ro",
    output: {flag: "-o", takes_value: true},
    headers: {flag: ["-H", "--header"], takes_value: true, repeat: true},
} as const;

const NO_FLAGS = {force: false, recursive: false, recursive_only: false, output: undefined, headers: []};

const FLAG_CASES: [args: string, flags: object, positionals: string[]][] = [
    ["", {}, []],
    ["a b", {}, ["a", "b"]],
    ["a -f b -r", {force: true, recursive: true}, ["a", "b"]],
    ["-rf a", {force: true, recursive: true}, ["a"]],
    ["-ro a", {recursive_only: true}, ["a"]],
    ["--force a", {force: true}, ["a"]],
    ["-o out a", {output: "out"}, ["a"]],
    ["-oout a", {output: "out"}, ["a"]],
    ["-fo out a", {force: true, output: "out"}, ["a"]],
    ["-o -f a", {output: "-f"}, ["a"]],
    ["-o one -o two", {output: "two"}, []],
    ["-H one --header two", {headers: ["one", "two"]}, []],
    ["-f -- -r", {force: true}, ["-r"]],
    ["- a", {}, ["-", "a"]],
];

for (const [args, flags, positionals] of FLAG_CASES) {
    test(`splits the arguments "${args}"`, () => {
        expect(split_args(args.split(" ").filter((arg) => arg !== ""), FLAGS)).toEqual({flags: {...NO_FLAGS, ...flags}, positionals, error: null});
    });
}

test("explains mistakes in arguments", () => {
    expect(split_args(["-z"], FLAGS).error).toBe("Unknown flag: -z");
    expect(split_args(["-fz"], FLAGS).error).toBe("Unknown flag: -z");
    expect(split_args(["--nope"], FLAGS).error).toBe("Unknown flag: --nope");
    expect(split_args(["a", "-o"], FLAGS).error).toBe("Expected a value after -o.");
});
