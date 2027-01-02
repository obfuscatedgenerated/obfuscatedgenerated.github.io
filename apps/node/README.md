# OllieOS on Node.js

A terminal-based port of [OllieOS](https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io), running via a Node.js wrapper.

## Goals

- Provide a near-complete terminal version of the OllieOS website.
- Enable package testing and development within the environment.
- Integrate with the [real filesystem for seamless editing.](#editing-files)
- Polyfill browser features using Node.js, without full DOM emulation.

---

## Installation

You need Node.js 22 or newer.

Download `OllieOS-node` from the [latest release](https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io/releases/latest) and unzip it. Then, in the unzipped folder:

```bash
npm install
```

## Running

Start the OS:

```bash
npm start
```

For best results, use a modern terminal with support for ANSI escape codes and Sixel graphics (e.g. Windows Terminal).

To start without clearing the terminal (useful for debugging):

```bash
npm start -- --no-clear
```

---

## Node-Specific Programs

The Node.js wrapper provides additional utilities available within the OS:

- `appdata` – Opens the [app data directory](#editing-files).
- `update` – [Updates OllieOS](#updating) to the latest version.

---

## Adding `ollieos` to Your PATH

In the unzipped folder, use `npm link` to make `ollieos` globally available:

```bash
npm link
```

Now you can run it from anywhere:

```bash
ollieos
```

Pass `--no-clear` to skip terminal clearing:

```bash
ollieos --no-clear
```

Pass a program to run it by itself, without starting the rest of the OS. Anything after its name is passed on to it, and it exits with the same exit code:

```bash
ollieos pkg add skylight
```

Options for OllieOS itself go before the program:

```bash
ollieos --root my_folder pkg list
```

<!-- TODO: put back once piped input works again

You can pipe commands split by newlines into OllieOS:

```bash
echo "cat credits.txt" | ollieos
```

-->

To remove the global link:

```bash
npm rm --global ollieos
```

---

## Updating

Run the `update` program, then restart OllieOS. Your files are [kept separately](#editing-files), so they aren't affected.

---

## Editing Files

OllieOS ships with the `RealFS` filesystem implementation. Files are stored in your real OS's app data directory:

- **Windows**: `%APPDATA%/ollieos`
- **macOS**: `~/Library/Application Support/ollieos`
- **Linux**: `~/.config/ollieos`

To open the `fs` directory in your file explorer from within OllieOS, use the `appdata` program.

You can directly edit these files, and changes will reflect in OllieOS.

To keep files somewhere else, pass the folder to use with `--root`. It is created if it doesn't exist:

```bash
ollieos --root my_folder
```

The UEFI version uses the same layout, so you can open the files on its USB stick by passing the `ollieos` folder on it. Use this to install packages onto the stick, as the UEFI version has no internet access:

```bash
ollieos --root E:/ollieos
```

The programs in that folder's `/bin` are left alone, as they belong to the version it's for. You get the Node.js version's programs instead while using it.

**Note:** Files should use **CRLF** line endings. No conversion is done to avoid corrupting binary files.

---

## Running From Source

You need [pnpm](https://pnpm.io) as well.

```bash
git clone https://github.com/obfuscatedgenerated/obfuscatedgenerated.github.io.git
cd obfuscatedgenerated.github.io
pnpm install
pnpm --filter @ollieos/node start
```

To build what goes in the release, run `pnpm --filter @ollieos/node build`. It ends up in `apps/node/dist`.
