# A panel type can be of kind command

- **Date:** 2026-12-09
- **Area:** [Types from the config folder](../architecture/panels.md#types-from-the-config-folder)

## Decision

A panel type's `panel.json` can say `"kind": "command"`: its script prints text, which shows as a `command` panel shows what its command printed, drawn and run by the `command` panel's own code, given the type's script, its declared options and its manifest's interval.
A plugin gives a panel that shows a script's output this way, listed in `panels` as any type, so `plugin.json` has no list of scripts of its own.
The built-in `command` type keeps its command line, which is configuration rather than an extension.

## Why

The `command` panel then works as much like the other panels as its way of working allows: listed, named, given options, switched off and tested as every type a plugin carries is, and one implementation draws both.
A plugin's panel keeps its title, icon and interval in its manifest, not in every layout entry naming it.

## Turned down

- A new kind under another name (`text`) drawn by the command panel's code made shareable: the same thing, with a second name for the command panel.
- `scripts` in `plugin.json`, a `command` entry naming one by path: half a panel type without its manifest, its title, icon and interval in every layout entry, and two ways for a plugin to give a panel.
- The same without listing, the panel checking the path lies in a plugin in force: an exception to [0333](0333-a-plugins-manifest-names-every-file-the-app-reads-of-it.md) for the same half-type.
- A plugin's scripts run through the login shell: breaks [0334](0334-every-script-a-plugin-runs-is-javascript-on-the-apps-own-node.md).
- Nothing new, a `script` pointing into a plugin's folder: switching the plugin off would not take the panel.
