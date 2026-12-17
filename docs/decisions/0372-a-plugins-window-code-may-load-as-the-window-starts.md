# A plugin's window code may load as the window starts

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0351](0351-plugins-carry-code-in-the-window-and-on-the-apps-node.md): beside the moments it is first needed, a plugin's window code loads as the main window starts where its manifest says `start`.

## Decision

A plugin's manifest may say `"start": true` in `window`, and the main window then loads its window code as it starts and whenever the plugin comes into force, beside the moments it loads at when first needed; a window of a plugin's own still loads only that plugin's code.
It came with the window API's 1.3.

## Why

A plugin that only adds items to a session's menu has nothing else that would load it: no file it opens, no panel of its own, no plugin requiring it.
Each plugin chooses it for itself, so the cost of loading at start is paid only for the plugins that need it.

## Turned down

- Loading every plugin's window code as the window starts: each plugin's cost paid on every start, which 0351 turned down.
- A `load` field naming a moment, `"start"` among later ones: one moment is needed now, and another can be added without breaking a manifest.
