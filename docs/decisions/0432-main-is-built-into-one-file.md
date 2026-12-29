# Main is built into one file

- **Date:** 2026-12-29
- **Area:** [Build](../architecture/build-and-checks.md#build)

## Decision

esbuild builds the main process into `dist/main/main.js`, with a file of its own for each piece that runs as a process or a worker: the plugins' host, their worker and the `claude-ui` command.
`tsc` type-checks main and writes nothing.
The packages in `dependencies` stay outside it, loaded from `node_modules`.
Where a built file is, is named in one module, `src/main/built-files.ts`, and no other module of main's finds one from its own folder, but the plugins' host, which finds the worker beside it.

## Why

The app is to import the plugin contract from the plugin kit by its package name, which `tsc` leaves in the compiled code for Node to find; built in, there is nothing to find at run time, in a worktree or a packaged app either.
The preload, the window and the plugins were built by esbuild already, and several other Electron apps bundle their main process too, Signal, Mattermost and Insomnia among them.
A module built into one file no longer runs from its own folder, so a path written from there would be wrong without anything saying so until it is used; one module can be held to a test.

## Turned down

- Keeping `tsc`'s output, and compiling the kit into a `node_modules` below `dist/`: tried, and it works, but it takes a second tsconfig for main, a written `package.json` and a check of each packaged app.
- Building the packages in too: `node-pty` is a native module and has to stay outside, and the others gain nothing by it.
