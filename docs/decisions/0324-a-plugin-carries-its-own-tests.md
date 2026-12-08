# A plugin carries its own tests

- **Date:** 2026-12-07
- **Area:** [Build and checks](../architecture/build-and-checks.md#the-windows-checks)
- **Partly replaced** by [0325](0325-a-plugin-is-named-by-its-vendor-and-its-own-name.md) on 2026-12-07: the tests sit in `bundled/plugins/<vendor>/<name>/test/`.
- **Partly replaced** by [0329](0329-a-plugin-is-written-against-the-plugin-kit-package.md) on 2026-12-09: the tests import their plugin and the plugin kit package, `@claude-ui/plugin-kit/testing` in `packages/plugin-kit/`, not the plugins it requires.

## Decision

A plugin the app ships keeps its tests in its own folder, `src/plugins/<name>/test/`, the one exception to every test living under `test/`.
They may import their plugin, the plugins it requires, the plugin contract and a plugin test kit (`src/plugin-kit/`), which does what the app does with a plugin, such as checking its manifest; nothing else of the app.
The plugin's own code still imports only the contract ([0312](0312-artifacts-are-a-plugin-the-app-ships.md)), and the app never imports a plugin or its tests.
A check of a plugin against the app's own code, such as a copy of the app's types matching the originals while both exist, stays with the app's tests in `test/unit/plugins/<name>/`.

## Why

The app is to stay small, with the tools for people to build their own extensions on it; a plugin that holds its tests, against a kit rather than the app's insides, is a whole thing that can be copied with them, and the kit is the start of the tools a person's own plugin would test with.

## Turned down

- A plugin's tests under `test/unit/plugins/<name>/`, as before: the repo's rule kept whole, but a plugin would not be whole without the app's test tree.
- A plugin's tests importing whatever of the app they need: easier now, but the kit would never take shape, and the tests would tie the plugin to the app's insides.
- A plugin's code importing the app too: less copying, but a plugin the app ships could then do what a person's own cannot.
