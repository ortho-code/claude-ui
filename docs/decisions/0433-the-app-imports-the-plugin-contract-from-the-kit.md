# The app imports the plugin contract from the kit

- **Date:** 2026-12-29
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0329](0329-a-plugin-is-written-against-the-plugin-kit-package.md): the contract's source is in the plugin kit package rather than in the app.

## Decision

The plugin contract's source is the plugin kit's own (`packages/plugin-kit/src/contract.ts`), and the app imports it by the kit's package name, `@claude-ui/plugin-kit`, as a plugin does.
The name leads to the kit's source wherever the app is built, checked or tested, and the build puts what the app uses of it into the app's own files.
The kit stays in this repository, and is to be published from it.

## Why

A kit that somebody without this repository can use must hold what it gives, rather than reach into the app for it.
Main is built into one file ([0432](0432-main-is-built-into-one-file.md)), so the package's name need not be found at run time, which was why 0329 left the contract in the app.
Other apps that publish packages for their plugins, such as Grafana and Theia, keep them in the app's repository.

## Turned down

- npm workspaces: turned down in 0329, and the reason still holds.
- A repository of its own for the kit: the kit and the app's code behind it change together, and its window checks need a build of the app.
