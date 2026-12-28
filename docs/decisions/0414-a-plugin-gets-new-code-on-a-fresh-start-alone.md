# A plugin gets new code on a fresh start alone

- **Date:** 2026-12-28
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0351](0351-plugins-carry-code-in-the-window-and-on-the-apps-node.md): a plugin's window code is no longer loaded again when its entry, its stylesheets or its tokens change, and one switched off after two throws comes back by Load again too; [0352](0352-a-plugins-main-code-runs-in-one-host-a-worker-each.md): a host that stopped twice starts again once a plugin is loaded again; [0365](0365-a-throw-nothing-caught-is-named-with-the-plugin-its-stack-runs-through.md): such throws switch a plugin off until it is loaded again, not only until the app starts again.

## Decision

A plugin's window code that is loaded stays as it was loaded when its files change on disk; only a `plugin.json` that takes the plugin out of force, by a mistake in it for one, takes it out.
It gets its newest code on a fresh start, and each of these is the same one: **Load again**, on the plugin's error line and beside it in Settings › Plugins; the plugin coming into force again, as when it is switched off and on in the settings; and the app starting.
A fresh start takes every file of the plugin afresh, its modules' imports and its main code among them, forgets what it threw and how often its main code stopped, and takes away what was said of it.
A fresh start reaches every window with the plugin's code and lets the plugins' host start again where it had stopped twice; Load again also loads again the plugins requiring it that went out with it.
A plugin whose code did not load is not tried again by a change on disk either; a file its `window` names that is not there leaves the plugin in force, its error line naming the file as its code is loaded.

## Why

Loading on a save picked up a change to the entry and the stylesheets alone, so a plugin of several files ran old and new code together, and nothing said so.
Whoever edits a plugin, a person or an AI, knows when its files fit together again, and the app does not: several files are saved one after the other, and a build empties its folder before it fills it.
One way back for a plugin that works and one that was switched off is one thing to learn, and a fix no longer needs the app restarted, which ends every session running in it.

## Turned down

- Loading again on a change of any file of the plugin's: half-finished work would load, throw and be switched off, and the app would watch every folder of every plugin.
- Following the entry's imports to know which files count: an import whose path is computed is missed, which leaves old code running unnoticed.
- Bringing a plugin that was switched off back on a save: work half done would crash again.
