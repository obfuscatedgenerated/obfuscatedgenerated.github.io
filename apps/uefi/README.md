# OllieOS UEFI

OllieOS running straight off the firmware, with no OS underneath. The [lean distro](../../packages/distro-lean) is bundled into one file and run by [QuickJS](https://github.com/quickjs-ng/quickjs), and the whole lot ends up in a single `BOOTX64.EFI`.

Files are saved to an `ollieos` folder on the drive it booted from. If that can't be written to, they're kept in memory and lost on reboot.

- `src-os` - the TypeScript side: polyfills, terminal driver, filesystem
- `src-efi` - the C side: entry point, the `efi` object used by `src-os`, and a tiny libc for QuickJS

## Requirements

- Node.js 22+ and pnpm
- Git
- GCC (MinGW), CMake and Ninja
- QEMU, if you want to run it in a VM

On Windows, everything but Node, pnpm and Git can come from [MSYS2](https://www.msys2.org):

```bash
pacman -S mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-cmake mingw-w64-ucrt-x86_64-ninja mingw-w64-ucrt-x86_64-qemu
```

Then add `msys2\ucrt64\bin` to your PATH.

It has to be MinGW, as `.efi` files are Windows style executables. Building on Linux or macOS hasn't been tested.

## Building

From the root of the repo:

```bash
pnpm install
```

Then from this folder:

```bash
pnpm build
```

The first build takes longer, as it downloads and compiles QuickJS. The result is `esp/EFI/BOOT/BOOTX64.EFI`.

`pnpm build:os` and `pnpm build:efi` build each half separately. The JS is baked into the `.EFI`, so changes to `src-os` need both.

## Running in QEMU

```bash
pnpm qemu
```

This builds it first. `console.log` goes to the serial port, which shows up in the terminal you ran it from.

Saved files survive a `reboot`, but are lost when you close QEMU. Its support for writing to a folder is buggy, so writes go to a temporary file instead of `esp`.

If QEMU grabs your mouse, press Ctrl+Alt+G.

## Running on a real PC

You need a 64-bit x86 PC with UEFI. The only drive it writes to is the one it booted from.

1. Format a USB stick as FAT32. **This wipes it.**
2. Copy the `EFI` folder from `esp` onto it, so the stick has `EFI/BOOT/BOOTX64.EFI`.
3. Turn off Secure Boot in the UEFI settings, as the file isn't signed. If the drive is encrypted with BitLocker, get your recovery key first, because Windows may ask for it.
4. Open the boot menu and pick the stick. If it's listed twice, use the one marked UEFI.

Run `shutdown` when you're done, take the stick out, and turn Secure Boot back on.

## Installing packages

The UEFI version has no internet access, so install packages with the [Node.js version](../node) instead. Pass it the `ollieos` folder on the stick, then use `pkg` as normal:

```bash
ollieos --root E:/ollieos
```

For QEMU, use `esp/ollieos` in this folder. Changes show up the next time you run `pnpm qemu`.
