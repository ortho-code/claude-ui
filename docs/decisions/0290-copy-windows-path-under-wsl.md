# Copy Windows path under WSL

- **Date:** 2026-12-02
- **Area:** [UI conventions](../architecture/ui-conventions.md#ui-conventions)

## Decision

Under WSL, every menu of the app's own that offers Copy path offers Copy Windows path after it: an Editor tab's, a file's own window's, a project heading's and a panel's folder mark's.
It copies the path as Windows reaches it, turned by `wslpath -w`; where wslpath cannot be run or prints nothing, the toast says so and nothing is copied.
Off WSL the item is not there.
The list contract's `copy` verb gets no field for a path's Windows form for now.

## Why

A path the app holds is a Linux path, which a Windows program, such as Explorer or an editor on Windows, cannot open; under WSL it needs the `\\wsl.localhost\<distro>\…` form, or `C:\…` for a path under a mounted drive.
Both forms are wanted, at different moments: a WSL shell takes the Linux path and a Windows program the other.
Copying the Linux path when the Windows form fails would put a path on the clipboard that the program it was meant for cannot open, and with the toast saying it worked.

## Turned down

- A modifier on Copy path, such as Shift, for the Windows form: no extra item, but nothing shows that it exists.
- A setting for which form Copy path gives: one item, but it hides the form not chosen, which is wanted at other moments.
- "Copy path for Windows" as its words: longer, and "Copy Windows path" sits under "Copy path" as its variant.
- A field on the `copy` verb that lets a panel type ask for the Windows form: no panel type copies a path that needs it yet, and adding the field later changes nothing a type already does.
