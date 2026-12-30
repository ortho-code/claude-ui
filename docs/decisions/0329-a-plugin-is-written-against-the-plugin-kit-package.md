# A plugin is written against the plugin kit package

- **Date:** 2026-12-09
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0433](0433-the-app-imports-the-plugin-contract-from-the-kit.md) on 2026-12-29: the contract's source is in the package, and the app imports it from there.
- **Partly replaced** by [0437](0437-the-plugin-kit-declares-its-testing-part-and-the-app-implements-it.md) on 2026-12-29: the testing part is declared in the package and implemented by the app.
- **Partly replaced** by [0438](0438-the-plugin-kit-declares-its-window-part-and-imports-nothing-of-the-app.md) on 2026-12-29: so is the window part.
- **Partly replaced** by [0443](0443-the-plugin-kit-is-ortho-codes-on-npm.md) on 2026-12-30: the package is named `@ortho-code/claude-ui-plugin-kit`.

## Decision

A plugin the app ships imports its own folder and the plugin kit package, `@claude-ui/plugin-kit` in `packages/plugin-kit/`, and nothing else, as a plugin from outside the app would: its script the contract, `@claude-ui/plugin-kit`, its tests also the kit's testing part, `@claude-ui/plugin-kit/testing`, which reads, runs and draws a plugin by the app's own code, and its window part, `@claude-ui/plugin-kit/window`, the app's own window checks' harness, which boots the window with the plugins in force and what their runs printed, as main would tell of them.
A plugin's tests no longer import the plugins it requires; they read them as the app does (`readPlugin`).
The package's name resolves through `paths` in `tsconfig.json`, which esbuild reads too, and an alias in `vitest.config.ts`.
The contract's source stays in the app (`src/shared/plugins/contract.ts`), which imports it there, and the package's own file gives it to plugins.
eslint holds each plugin to its own folder and the package, and fallow's layers keep a plugin's script from the testing part and the contract from the rest of the app.

## Why

A plugin is to be a project of its own, which could leave the repository as it is; it can only if nothing in it reaches past its folder but a package it could depend on from outside.
Main is compiled by tsc, which keeps an import of a package's name as written, and no installed package answers it at run time; with the contract's source in the app, main reads it as before, and moving it into the package waits for the package to be built and published.
fallow's layers are globs, one for every plugin, so they cannot tell a plugin's own folder from another's; an import pattern can, for any plugin folder.

## Turned down

- npm workspaces: a worktree has no `node_modules` of its own, so the package's name would resolve to the main checkout's copy, and a worktree would test that.
- The contract's source moved into the package now: main would need bundling by esbuild first, a change to how the app is built and packaged.
- A fallow layer per plugin: each new plugin would need a layer of its own before it could be checked.
- The icon names moved into the package so the contract can name them: they are the keys of the app's drawings; a kind's `icon` is a string, which the manifest's check holds to an icon the app has.
