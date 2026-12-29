# The plugin kit owns the types of what window code is handed

- **Date:** 2026-12-29
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0435](0435-the-plugin-kit-owns-the-helpers-main-code-bundles.md) and [0436](0436-the-plugin-kit-owns-the-helpers-window-code-bundles.md) on 2026-12-29: what main code is handed, and the helpers either half bundles, are the kit's own too.

## Decision

The types of the window API, the panel contract and the app's components as a plugin's window code is handed them are the plugin kit's own source, in `packages/plugin-kit/src/app/`, and the app builds what it hands a plugin against them, importing them as `@claude-ui/plugin-kit/app`.
The shapes that reach past the window, such as a checkout's changes, a session's requests and what the app opens, sit beside the contract in the kit's main entry, `@claude-ui/plugin-kit`, and `…/app` and `…/main` give those they gave before.
None of them imports the app, which the check of the layers holds.
Where such a type was derived from a value of the app's, such as the names of its icons, the kit writes the words out and the app's value is checked to have exactly those.
What main code is handed, and the helpers either half bundles, still come from the app's own files.

## Why

`…/app` took these types from the app's own files, so nobody could type-check a plugin's window code without the app's source.
Main and `src/shared` use most of the shapes too, and `…/app` brings the window's own declarations with it, which main must not have; so those shapes are in the main entry, which also gives a plugin one place for what its window code and its main code share.

## Turned down

- Leaving the types in the app and shipping generated declarations of them: any type an app file mentions would come along, and nothing would show a change to one as a change to what plugins are promised.
- An entry of its own for the shared shapes: one more name for a plugin's author to know, for types that go with the contract.
