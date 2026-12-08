# Every script a plugin runs is JavaScript on the app's own Node

- **Date:** 2026-12-08
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

Every script a plugin runs, its links' and the scripts of the panel types it carries, is a `.js` or `.mjs` file, run on the app's own Node with the app's environment; a `run` naming any other is a mistake in `plugin.json`.
A plugin's panel type's script runs in the panel's folder with the panel's variables and timeout, as any panel's does, plus the plugin's data folder, and only while its plugin is in force.
There is no exception: a script that needs another language, a Node newer than the app's, a package with native code built for another Node, or a folder's environment (a token a tool sets there) is started from such a file, which gets what it needs itself.
A panel type in `panel-types/`, a `command` panel and a terminal still run through your login shell.

## Why

No Node need be installed on a machine a plugin is copied to, every machine runs one version, nothing a shell's startup files print gets in the way, and no executable bit can be lost in a copy; one rule holds in all of a plugin.
A wrapper of a few lines covers every case the rule leaves out, so an opt-out waits for a case it cannot; added later, such as `"runtime": "shell"` on a `run`, it breaks no plugin.

## Turned down

- A plugin's panel types run through the login shell, as every panel type's are: a type moved into a plugin would run exactly as before, but a plugin would run its scripts two ways.
- Any language, run directly with the app's environment rather than through the shell: brings back the executable bit and an interpreter that must be on the app's `PATH`.
- Every panel type on the app's Node, `panel-types/` too: one rule in the whole app, but a change to every existing type at once.
