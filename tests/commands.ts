/**
 * What to type, and the lines it should print (without blank ones).
 */
export type Step = [command: string, output: string[]];

// Run in order in the same shell, on every kind of disk. Nothing in here knows about the browser.
// TODO: once there is an in-memory filesystem, also run these on a kernel in plain node with a fake terminal, which would take seconds
export const COMMANDS: { [name: string]: Step[] } = {
    "directories": [
        ["mkdir work", []],
        ["cd work", []],
        ["pwd", ["/home/work"]],
        ["mkdir -p one/two", []],
        ["ls one", ["two"]],
        ["mkdir a/b", ["No such directory: /home/work/a"]],
        ["cd nowhere", ["No such directory: nowhere"]],
        ["cd -x", ["Unknown flag: -x"]],
    ],
    "moving files": [
        ["touch a.txt", []],
        ["mv a.txt b.txt", []],
        ["ls", ["b.txt one"]],
        ["mv b.txt b.txt", ["Cannot move /home/work/b.txt onto or into itself."]],
        ["mv b.txt one", []],
        ["ls one", ["b.txt two"]],
        ["touch b.txt", []],
        ["mv -n b.txt one", ["File or directory already exists: /home/work/one/b.txt"]],
        ["mv b.txt one -n", ["File or directory already exists: /home/work/one/b.txt"]],
        ["mv b.txt", ["Specify the source and destination."]],
        ["mv --force b.txt one", ["Unknown flag: --force"]],
    ],
    "moving directories": [
        ["mv one three", []],
        ["ls", ["b.txt three"]],
        ["ls three", ["b.txt two"]],
        ["mv three three/two", ["Cannot move /home/work/three onto or into itself."]],
    ],
    "a file named after its directory": [
        ["mkdir cat", []],
        ["touch cat/cat", []],
        ["ls cat", ["cat"]],
        ["rm cat/cat", []],
        ["ls cat", []],
    ],
    "deleting": [
        ["rm three", ["Directory is not empty. Refusing to delete without -rf flag."]],
        ["rm cat", []],
        ["rm three -fr", []],
        ["ls", ["b.txt"]],
        ["cat three/b.txt", ["File not found: /home/work/three/b.txt"]],
        ["cat -- -x", ["File not found: /home/work/-x"]],
    ],
    "the shell": [
        ["echo 'two  spaces'", ["two  spaces"]],
        ["name=ollie", []],
        ["echo $name", ["ollie"]],
        ["echo '$name'", ["$name"]],
        ["alias hi='echo hello'", []],
        ["hi", ["hello"]],
        ["alias hi", ["alias hi='echo hello'"]],
        ["unalias hi", []],
        ["unalias hi", ["unalias: hi: not found"]],
        ["notacommand", ["Command not found: notacommand"]],
    ],
    "protected files": [
        ["upload /bin", ["Permission denied: /bin"]],
    ],
};
