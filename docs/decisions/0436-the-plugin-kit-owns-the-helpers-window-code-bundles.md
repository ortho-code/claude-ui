# The plugin kit owns the helpers window code bundles

- **Date:** 2026-12-29
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0366](0366-the-plugin-kit-gives-window-code-its-types-apart-from-the-helpers-it-bundles.md): the helpers are the kit's own rather than the app's, and in two entries.
- **Replaces in part** [0434](0434-the-plugin-kit-owns-the-types-of-what-window-code-is-handed.md): the helpers window code bundles no longer come from the app's own files.

## Decision

The helpers a plugin's window code bundles are the plugin kit's own source, in `packages/plugin-kit/src/app/helpers/`, and import nothing of the app.
Those a plugin can count on are given by `@claude-ui/plugin-kit/app/helpers`: the holder of its API, the typed calls to its main code and events from it, and a store.
The others, among them the run gate a panel runs by with its driver, the reading of a panel's options, the questions a checkout's changes answer and the step of an ordering move, are given by `…/app/helpers/experimental`, and may change in any version.
The app's own store, and its panels that run something or take options, use many of the same helpers.
The rules main or `src/shared` needs too, which cannot import code written for a window, sit beside the contract with the one for where a panel runs, and reach the app through `…/internal/shared`, which a lint rule keeps from every shipped plugin and which is to be left out of the published package.
A plugin's panel no longer checks its options itself: its host's `prepare` does, answering what is wrong with them, the folder the panel goes to and how its header names it.

## Why

A kit that somebody without this repository can use must hold what it gives.
Checking a panel's options asks main what a path points at, over the window's bridge, which the app promises to nobody; as a call on the host it is the app's to answer, and any plugin's panel can ask it.

## Turned down

- The check in the kit, calling the bridge: a plugin would carry a call to something the app may change in any version.
- A check of its own in the main code of each plugin: the app's check of an option, and its words for what is wrong, would be written again in every plugin.
