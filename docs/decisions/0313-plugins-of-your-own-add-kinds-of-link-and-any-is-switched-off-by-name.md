# Plugins of your own add kinds of link, and any is switched off by name

- **Date:** 2026-12-04
- **Area:** [Links](../architecture/sessions.md#links)
- **Partly replaced** by [0325](0325-a-plugin-is-named-by-its-vendor-and-its-own-name.md) on 2026-12-07: a plugin of your own is a folder in `plugins/<vendor>/`, named `<vendor>/<name>` there and everywhere, and one is no longer left out for being named as one read before it.
- **Partly replaced** by [0326](0326-settings-lists-the-plugins-that-are-not-in-force.md) on 2026-12-07: a mistake that keeps a plugin out is listed in Settings › Plugins as well as the log.
- **Partly replaced** by [0334](0334-every-script-a-plugin-runs-is-javascript-on-the-apps-own-node.md) on 2026-12-08: every script a plugin runs is a `.js` or `.mjs` file on the app's own Node; none runs through the login shell.
- **Partly replaced** by [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) on 2026-12-17: a kind is named by its plugin's full name and its own id.
- **Partly replaced** by [0375](0375-kinds-and-their-fields-are-named-by-their-plugins-full-name.md) on 2026-12-18: a plugin with a kind whose id another plugin's kind has is no longer left out.

## Decision

A folder in `plugins/` in the config folder is a plugin of your own, named after the folder, written against the same contract as the plugin the app ships ([Plugins of your own](../plugins.md)); what it adds today is kinds of link.
Its `plugin.json` may carry comments and trailing commas, as every file in the config folder may.
A script ending in `.js` or `.mjs` runs on the app's own Node, for a plugin of yours as for the app's; any other runs through your login shell, as a panel type's script does.
A run prints links per session: a session it names has its links replaced, one it does not name keeps them, and a run handed every session replaces them all.
The app keeps each plugin's last good links in `plugin-links/` beside its own data, written by the app alone, and gives each plugin a folder of its own, `plugin-data/<name>/`, for what it keeps between runs, which the app never writes into.
`plugins` in `settings.json` switches a plugin off by its name, the one the app ships included: its kinds go and its script stops being run, what a run still going prints not kept, while its stored links are kept, so switching it on again shows them at once; Settings has a Plugins section that says so and names a mistake in the setting.
A plugin of yours named as one read before it, or with a kind whose id is taken, is left out whole, and a name in `plugins` that no plugin has is noted in the log; mistakes go to the log until Settings lists the plugins.

## Why

A kind of link that belongs to one person's way of working, such as a todo list, should not have to be the app's to show on a session, and the app's own artifacts proved the contract first.
A JavaScript plugin needs no Node installed when it runs on the app's own; any other language still runs, the way a panel type's does.
A run is handed the sessions whose records changed, so replacing the links of the sessions it names lets it print only those, without keeping a copy of all the others.
Kept apart from `meta.json`, a plugin's output cannot damage the app's own data, and the links show from launch, before the first run ends.
A plugin the app ships cannot be removed, so a setting by name is the one way that switches off a bundled plugin and one of yours alike, as a bundled view or needs-you type is changed by its id.

## Turned down

- A plugin of yours always run through the login shell: one path for every script of yours, but a JavaScript plugin would need Node installed and on that shell's `PATH`.
- Every link printed by every run: a run handed only the changed sessions would have to keep a copy of the others to print them again.
- The links kept in `meta.json`: one file fewer, but a plugin's output could damage the app's own data, which `panel-data/` was kept apart for.
- `panel-types/` folded into `plugins/` in the same step: the whole of it at once, but a move of everyone's panel types in a change about links.
- Plugins the app ships only: smallest, but nothing would prove the contract outside the app.
- Switching off by removing the folder: works for yours, never for one the app ships.
- `plugin.json` read as strict JSON: one file in the config folder that would refuse the comments every other one takes.
