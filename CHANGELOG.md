# Changelog

Major versions and the minor versions that added something worth mentioning. Patch releases and anything not listed are in the tags and git history.

## 3.15.0: Contain yourself

Programs can now keep their metadata in a header at the top of their `.js` file, so a program is a single file you can copy anywhere and run. The latest version of `pkgbuild` adds the header for you.

```js
/* <ollieos>{"name": "hello", "description": "Says hello.", "usage_suffix": "", "arg_descriptions": {}, "compat": "3.0.0"}</ollieos> */
```

For compatability with older OS versions, the JSON files are still emitted by default, and you should submit them to the repo still. Newer OS versions also still fall back to JSON files to support packages not yet rebuilt.

Built-in programs use headers too, so there are no longer any `.json` files in `/bin`.

Virtual machines now run entirely in their own isothread, including their kernel. Nothing inside one can reach the host, and one that gets stuck no longer freezes the page. 

If updating a package fails, such as from losing connection, the old version is now kept. Previously, it could be removed with nothing to replace it.

The UEFI version now saves your files to the drive it booted from. Function keys and Ctrl shortcuts also work on real hardware.

Programs can no longer get around protected paths by moving or deleting the directory they're in, or by writing the path differently on systems that ignore case. `erase_all` is no longer available to userspace programs.

The default .ash_profile now checks for `/bin/changelog.js` instead of `/bin/changelog.json`. It is updated automatically if you never edited it. If you have, change that line yourself, or the changelog won't show at login.

Builtin programs can now be built on a program package or distro level, which can allow you to add more to existing deployments or your UEFI installation. As of v3.15.2, you can use OllieOS node with a substitute root to interactively install packages on your UEFI media via `pkg`. Try running `ollieos --root E:\ollieos` (replace E with your USB's drive letter/mount path) to run the OS on your PC with the same files!

## 3.14.0: Bare metal

OllieOS now runs without an operating system! The UEFI version boots straight from a USB stick, using QuickJS and the lean distro. This marks a major milestone in the development of the OS as we begin to approach its 5th year. See the README in `apps/uefi` for how to run it.

The Node.js version can now be downloaded from the release instead of cloning the repo, and `update` updates it in place.

Added the `free` command to show memory usage.

`help` no longer lists shell syntax for every shell. Use `help ash` for how to use variables, exit codes, background commands and ifs.

`edit` is now a core program, so it's included in the lean distro.

The default .ash_profile only shows the changelog if the `changelog` command is installed. It is updated automatically if you never edited it (see previous changelog for manual edit, which has been retroactively updated to include this guard).

Fixed the lean distro showing an error at login about a missing motd.

For TypeScript packages, the `UserspaceTerminal` type is now called `UserspaceTTY`. The old name is still available as a deprecated alias.

Have a wonderful 2027!

## 3.13.0: Ifs, persist, and changelog

Added `test` to test an expression, returning exit code 0 if true and 1 if false.

Added if, else if, and else into ash scripts.

Added the persist command to persist variable values across sessions without having to touch .ash_profile or .ashrc.

Added the `changelog` command to read the latest, all, or a specific version of the changelog.

The latest changelog is shown at login automatically if the version changed since the last login.

Added automatic migration of .ash_profile and .ashrc if they are unedited.

If you have edited your .ashrc or .ash_profile, either add these changes manually, or delete them to have them migrated automatically.

If you never edited them, they will be migrated automatically.

`.ashrc` - add to the start
```
persist --load
```

`.ash_profile` - add to the end
```
if test exists /bin/changelog.js
    persist --load CHANGELOG_SEEN
    if test $VERSION > $CHANGELOG_SEEN
        echo
        echo "A new version has released since last login:"

        changelog
        persist CHANGELOG_SEEN $VERSION
    end
end
```

## 3.12.0: A proper TTY

Terminals have been rebuilt. The kernel now has a real TTY, and what it is shown on (the page, a window, SSH, telnet, Node, or a virtual machine's host) connects to it (terminal drivers).

Ctrl+C now stops programs that have hung over SSH and telnet, and Ctrl+L now works as expected.

The browser's own paste now works in the terminal, including on phones.

For privileged programs, `sdk.AbstractTerminal` and `sdk.lazy` have been removed. Use `process.create_tty` to make a terminal.

## 3.11.0: Friendlier terminals and markdown

Terminal windows now resize properly when maximised, and support clickable links and images like the main terminal does.

Screen reader support is now always on in every terminal, so the `reader` command has been removed.

Added `mdcat` to read markdown files with styling, and `pkg read` to read a package's long description.

Ctrl+L clears the screen and Ctrl+D logs out.

Added `ollieos/lib/markdown` and `ollieos/lib/archive`.

## 3.10.0: Argument parsing

Programs now parse arguments properly, so ordering doesn't matter, and flags can be combined. For example, `program -abc` is equivalent to `program -a -b -c`.

3rd party programs can use `ollieos/lib/args` to parse arguments in the same way.

## 3.9.0: Better prompt

Command history is now saved between sessions. Start a command with a space to keep it out of history.

The prompt supports Ctrl+C, Home, End, Delete, and the usual shortcuts for moving and deleting by word or line. These also work over SSH and telnet.

Added `ollieos/lib/keys` to help programs that read key combos normalise them.

(Also fixed the OS not booting if /tmp wasn't already present, oops!)

## 3.8.0: Drag and drop

Files can be dragged from your device onto any terminal. They are copied to `/tmp/drop` and their paths are inserted into your current command line.

`/tmp` is now cleared at boot.

## 3.7.0: File upload and download

Added the `upload` and `download` commands to transfer files with the host system.

Standardised platform capabilities and added the `requires_capabilities` field.

## 3.6.0: Tab completion of file paths

File paths can now be tab completed, closing one of the biggest usability gaps. Tab completion helpers are also now available to 3rd party programs.

Removal of FS kernel-level caching, caching layer implemented directly in localstorageFS instead.

FS bug fixes.

## 3.5.0: Virtualisation

The kernel now has a hypervisor subsystem which uses isothreads to run a fully isolated OllieOS instance.

Tweaked the return type of `Kernel.boot()`.

Added per-program protection to /usr/lib and a special /var/lib/private directory.

## 3.4.0: fsedit removed

## 3.3.0: Built in programs now use isothreads

On the release of v3, builtin programs remained imported as a module and thus could not run in an isothread. Now they are stored as files under `/bin` and so userspace programs can run them in their own thread, isolated from the kernel. The builtin code is fetched from the repo on first boot, and only updated if it has changed.

## 3.2.0: Loopback permission

Programs can declare `needs_loopback` which will prompt the user to allow them to connect to `localhost` etc. at program start.

## 3.1.0: Program invocation by path

Programs can now be invoked relative to the current working directory, so `./program` runs a program in the current directory, and `../program` runs one in the parent directory. Absolute paths are also supported, so `/tmp/program` runs a program in the `/tmp` directory.

## 3.0.0: Isothreads

Every userspace program now runs isolated, in a thread of its own, and talks to the kernel through an RPC layer. A misbehaving or malicious program can no longer reach the kernel, the filesystem's storage, or the page.

### New

- **Isothreads.** Userspace programs run in a web worker with an opaque origin, so they have no access to OPFS, IndexedDB, Cache Storage, cookies or the OS page. They can be killed outright, even mid-loop.
- **DOM programs stay isolated.** Programs that set `needs_dom` run in a sandboxed frame instead of a worker. The frame is the program's window, and `wind.dom` is its own document, so HTML, CSS and React work as before.
- **Ctrl+C** interrupts the foreground process, even one stuck in a loop or holding the keyboard.
- **Kernel functions.** A userspace program can export `kernel_funcs` and request one with `kernel.request_kernel_func()`. It runs in kernel space after the user allows it, and the rest of the program stays isolated.
- **Thread functions.** Programs can export `threads` and run them with `process.run_thread()`, to keep heavy work off the thread the program runs on.
- **Type safe sections.** Name a program's exports in the generic, e.g. `Program<{kernel_funcs: typeof kernel_funcs, threads: typeof threads}>`, and requests are checked by name, input and result.
- **Filesystem program lookup.** Programs are found on the filesystem instead of a registry. Builtins are described in `/bin`, and packages install to `/usr/bin` (programs) and `/usr/lib/<package>/` (everything else).
- **Isolated tab completion.** A package's completion runs in its own warm thread, so its code never loads in the kernel.
- **Platform URLs.** `platform.open_url()` opens http(s) links directly and asks before any other scheme.
- **Screen size.** `wm.get_screen_size()` gives the size windows can occupy, kept up to date.
- **Stricter package handling.** Package names, versions and file paths are validated, so a package can't install outside its own directory.

### Breaking changes

- Calls to the userspace API from a program are asynchronous. Await them, including `process.create_window()`.
- `kernel.request_privilege()` is removed. Use kernel functions, or `space: "kernel"` for programs that need full access for their whole run.
- Only `space: "kernel"` programs receive the real kernel. `start_privileged` now means the spawner vouches for the program: a kernelspace program skips its prompt, and a userspace program's kernel functions run without asking.
- `kernel.spawn()` is asynchronous.
- Programs can't create their own `Worker`. Use thread functions.
- `kernel.load_program()` is removed from userspace. Tab completion goes through `kernel.complete()`.
- The program registry is removed.
- Packages use a flat layout (`<program>.js` and `<program>.json`) and must be rebuilt with the 3.0 pkgbuild.
- The program API compat version is now 3.0.0, so programs written for 2.x won't run until updated.

### Packages

On first boot, packages installed under 2.x are moved to `/var/backup/packages/`. Run `pkg migrate` to reinstall them once the package repo has been rebuilt for 3.0. Until then, packages that haven't been rebuilt can't be installed.

## 2.10.0: Terminal userspace proxy

- Programs get a userspace proxy of the terminal instead of the terminal itself.
- The ANSI helpers moved to their own library. The old terminal properties remain as deprecated aliases.

## 2.9.0: Platform API

- A platform API for platform specific capabilities, used by the native ports.

## 2.8.0

- Rewrote the `edit` program.
- The porter network connection is made lazily.

## 2.7.0: SDK

- Exposed and documented the SDK of abstract classes, so packages can extend kernel implementations.
- Programs are loaded from blobs.
- Window focus handling, and `keep_terminal_open_after_run` for GUI launched programs.

## 2.6.0

- Processes inherit the working directory of the process that spawned them.
- Shutdown is coordinated over IPC.

## 2.5.0: Window layers and GUI programs

- Window composition layers (background, normal, top, plus privileged overlay and administrative).
- Programs can declare GUI properties (display name, icon, launch arguments).
- A windowed terminal that can run any command.
- Privilege requests are queued.

## 2.4.0: SSH

- An SSH server with virtual terminals, including resizing and persistent host keys.

## 2.3.0: Telnet and services

- Terminals split into an abstract terminal and implementations, allowing virtual terminals.
- A telnet server.
- Services can be enabled to start automatically, with protected privileged services.

## 2.2.0: Networking

- Networking through an abstract network manager, with the porter bridge implementation, so processes can listen and connect.
- Deployment moved to CI/CD with automatic tagging.

## 2.1.0: Userspace

- Programs receive userspace proxies of the kernel and filesystem instead of the objects themselves.
- Privilege requests, handled by a replaceable privilege agent.
- `/boot/init` is protected.

## 2.0.0: The kernel split

- The kernel is separated out of the terminal, which had been doing everything.
- Shells are an abstraction of their own, with the terminal reduced to input and output.
- The boot process moved into the kernel, and the init system can be changed.

## 1.4.0: Ignition

- Ignition, a systemd style init system, with services managed by `spark`.
- `jetty` for terminal sessions.
- Package triggers.

## 1.3.0: OPFS and IPC

- An OPFS filesystem implementation, with programs moved to the asynchronous filesystem API.
- Inter-process communication with services and channels.

## 1.2.0: Processes

- Process ownership, background processes, and the `ps` and `kill` commands.
- Tab completion for builtin programs.
- `pkg info` and `pkg browse`.
- Filesystem recovery.

## 1.1.0

- Aliases.
- Window animations, minimising and maximising, and window flags.

## 1.0.0: Windows

- A window manager, with draggable windows.
- Types for packages are built to a branch of the repo.

## 0.x: The concept

OllieOS started as a rough concept for a terminal portfolio site, built on an object oriented terminal and a registry of programs. Over the 0.x releases, the ideas of an operating system began to develop:

- **0.10:** the `pkg` package manager.
- **0.11:** a fuller filesystem with `mv`, `mkdir` and `touch`, and `.ollierc`.
- **0.12:** Node.js support, and programs moved from `async_main` to `main`.
- **0.13:** better variable substitution.
- **0.14:** site content moved to its own data repo.
