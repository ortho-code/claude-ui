# The Explorer is a plugin the app ships

- **Date:** 2026-12-10
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)
- **Partly replaced** by [0364](0364-a-plugin-draws-the-apps-components-through-look-alone.md) on 2026-12-17: the plugin kit gives no components to bundle, so a plugin's window of its own loads those `look` hands out, and a shipped plugin's build refuses one of the app's stylesheets rather than leaving it out.
- **Partly replaced** by [0368](0368-a-checkouts-changes-are-an-app-service-the-plugins-share.md) on 2026-12-17: its main code no longer answers the reads of a checkout's changes and of its working tree, which the app reads for every plugin.

## Decision

The Explorer is `claude-ui/explorer`, a plugin the app ships, whose panel type a layout places as `claude-ui/explorer/explorer`, with window code and main code of its own, reaching the app only through what any plugin is handed and the plugin kit.
Its main code answers its reads with the app's own reads of git, of folders and of a session's transcript, which the kit gives, the bases asked of the app and kept through its host, and tells its window code of a folder it watches as it changes.
It requires no other plugin: a press on a file opens through the app's openers, and it marks the file the opener of files says it shows.
For it, a plugin's panel type of kind `window` takes `cwd`, the folder its panel looks in, as the app's own kinds do, and a `panel.json` can declare an option of kind `choice`.
A plugin's window code is built without the app's own stylesheets its components import, since the window loads them already; the window of a plugin's own loads every component the kit gives, with its stylesheet.
A layout entry of the type `explorer` is read as the new one for one release.

## Why

The Explorer was the app's own because a list a script prints cannot draw a diff; window code can, so the Explorer can be what any plugin can be, switched off or replaced ([0356](0356-plugins-stand-apart-where-they-can.md)), and the panel contract is proven on it ([0359](0359-one-panel-contract-for-the-apps-panel-types-and-a-plugins.md)).
Taking `cwd` and declaring a `choice` are what the one panel contract says a plugin's panel can have, as the app's own panels do.
A plugin's copy of the app's stylesheets, loaded after them, applied them again later in the cascade, restyling the app's own elements while the plugin was loaded.

## Turned down

- The Explorer renaming `cwd` and taking its choice as text, to fit what a manifest could declare: every layout with an Explorer `cwd` would break, and the panel would lose the path's check and its resolving against the session's folder.
- The Explorer requiring the Editor and calling its API: it could be used with no other editor ([0356](0356-plugins-stand-apart-where-they-can.md)).
