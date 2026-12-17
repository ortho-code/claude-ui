# A plugin draws with the app's tokens, its own, and the app's components

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0364](0364-a-plugin-draws-the-apps-components-through-look-alone.md) on 2026-12-17: `look` is written out as an interface of its own, and it is the only way a plugin reaches the app's components' code.

## Decision

The custom properties the app draws with are public, listed in the plugins' contract and held to the app's stylesheets by a test.
A plugin may declare tokens of its own in `tokens`, each a CSS value naming the app's tokens or its own, set on the window's root as `--<vendor>--<plugin>--<name>` while its window code is loaded.
A plugin's stylesheet writes out no hex colour, colour function or `font-family` but through a token, which the plugin kit's `stylesheetProblems` checks, and the app's tests hold the plugins it ships to it.
Its window code is handed the app's own components as `app.look`: the menus, tooltips, tabs, header buttons, view button, resizer and icons, and the helpers they are built with, under the names and signatures the app's own code uses.

## Why

A look of the app's then reaches what a plugin draws too, and a plugin's menus and tooltips are the app's rather than copies that drift.
The kit is what the Editor draws with today, unchanged, so moving the Editor into a plugin changes nothing of how it looks.
The double dash between vendor, plugin and name is held by no app token and no token's name, so no two plugins' tokens meet, nor a plugin's and the app's.

## Turned down

- Tokens named with single dashes, `--<vendor>-<plugin>-<name>`: `acme/note-pad` and `acme-note/pad` would set the same one, and a plugin could set one of the app's.
- A kit of components written anew for plugins: a second set to keep like the app's.
- A plugin bundling its own copies of the app's components: copies drift from the app's, and from a look of the app's.
