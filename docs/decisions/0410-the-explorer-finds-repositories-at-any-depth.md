# The Explorer finds repositories at any depth

- **Date:** 2026-12-23
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)
- **Replaces in part** [0247](0247-the-explorer-shows-every-checkout-of-the-session.md): its "up to three folders down".

## Decision

The repositories inside the folder the Explorer looks in are found at any depth, with no limit on depth or on the folders read, skipping what was skipped before: `node_modules`, `vendor`, `.git`, the worktrees `claude -w` makes, and folder links.
The scan reads each folder once, a level at a time, many folders at once.

## Why

A WordPress folder whose plugin and theme sat four folders down showed neither under a limit of three, and any fixed depth, or a cap on the folders read, misses a project somewhere.
The scan runs in the background since [0409](0409-the-explorer-keeps-the-repositories-it-found.md), so its depth does not slow the panel, and reading each folder once, many at once, scanned a development folder of about 56,000 folders in about a second, where a folder at a time took up to 26 s (measured 2026-12-23).

## Turned down

- A higher fixed depth: it moves the folder a project goes missing in rather than removing it.
- A cap on the folders read: a large folder misses the projects past the cap.
- A depth setting, per panel or per project: with the scan off the read's path, it could only hide projects; a folder to skip waits for a real case.
