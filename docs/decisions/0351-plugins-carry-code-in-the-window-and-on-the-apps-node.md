# Plugins carry code in the window and on the app's Node

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0362](0362-the-window-api-is-version-1.md) on 2026-12-10: the window API is version 1, and a change that would break it comes as another version.
- **Partly replaced** by [0372](0372-a-plugins-window-code-may-load-as-the-window-starts.md) on 2026-12-17: beside the moments it is first needed, a plugin's window code loads as the main window starts where its manifest says `start`.
- **Partly replaced** by [0414](0414-a-plugin-gets-new-code-on-a-fresh-start-alone.md) on 2026-12-28: window code gets new code on a fresh start alone, never on a change of its files, and Load again brings back a plugin switched off after its throws.
- **Replaces in part** [0042](0042-script-describes-app-acts.md): a plugin's window code is a JavaScript module loaded into the window, with the bridge in reach; a panel type's script still only prints, and the app acts on it.

## Decision

A plugin may carry window code, a module its manifest names in `window`, exporting `activate(app)`, which the window loads from the app's own scheme, `claude-ui-plugin:`, serving the folders of the plugins in force with window code alone.
The window loads it when it is first needed: a file or page it opens is opened, a panel of one of its `window` panel types mounts, or a plugin requiring it loads; it is loaded again when its entry, its stylesheets or its tokens change, and everything it registered is taken back as it goes.
A plugin may also carry main code, a module its manifest names in `main`, exporting `activate(host)`, which runs on the app's Node and answers its window code's calls ([0352](0352-a-plugins-main-code-runs-in-one-host-a-worker-each.md)).
The window API is version 0, with no promise of stability until the Editor and the Explorer are written against it.
Every call the app makes into a plugin's window code through its API is caught: a throw is named with the plugin under the window and written to the log, and a second throw from the same place within a minute switches the plugin off until the next start.

## Why

The Editor and the Explorer are to be plugins the app ships, and they draw, keep what is open, and read git and folders, which a script that prints cannot do.
A plugin's scripts already run as you with all of Node, so code of its own in the window reaches nothing the plugin could not reach already; what is new is that its failure can stop the window, which the guard and the frozen window's restart ([0355](0355-a-frozen-window-offers-a-restart-without-the-plugins-window-code.md)) answer.
Loading a plugin's code when it is first needed keeps a plugin's cost off every start for panels and files perhaps never shown.

## Turned down

- A frame per plugin, sandboxed: a wall around the bridge that protects little while the plugin's main code has Node, and the menus, tooltips, drawer and keys would each need a protocol across its edge; it stays possible later as a kind of panel for plugins trusted less.
- TypeScript the app builds as it loads a plugin: a bundler inside the app, and every plugin rebuilt on each load.
- Loading every plugin's window code as the window starts: each plugin's cost paid on every start.
