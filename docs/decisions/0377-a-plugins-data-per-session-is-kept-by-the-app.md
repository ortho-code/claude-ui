# A plugin's data per session is kept by the app

- **Date:** 2026-12-18
- **Area:** [Processes](../architecture/processes.md#processes)
- **Extends** [0360](0360-a-panel-entrys-data-is-kept-by-the-app-a-part-for-the-entry-and-one-per-session.md): what it does for a panel entry's part beside each session, it does for a plugin's.

## Decision

A plugin's window code keeps a part of its own beside each session through `app.sessionData`, since the window API's 1.4, and the app keeps it, a file per plugin in `plugin-sessions/` beside its own data, without reading it.
The main window holds every part of the plugins in force before any plugin's `activate` runs, so the plugin reads one at once, and a part it keeps is held there before main writes it.
A session's part goes by the rule panel data follows: at once from every plugin's file when the app deletes the session, and otherwise at a write of the plugin's file once the session has neither a transcript on disk nor a tab.
A plugin switched off keeps its parts, which the app hands no window and writes nothing to but for a delete of a session it kept a part for.

## Why

Notes, pins, set aside, finishing and groups each keep something per session, and each is to become a plugin; what they keep must go when a session goes, which only the app can tell, and a plugin switched off could not clear anything.
Held in the window from its start, a part can decide a mark or a field at the first draw, rather than once the plugin has asked for it.

## Turned down

- The plugin keeping it in its own data folder: it would miss every delete while switched off, and need main code to know which sessions exist.
- A key per plugin in `meta.json`: the app's own file, where a plugin's broken part could cost the app its data.
- Forgetting a part only on the app's delete, as `meta.json`'s notes are: a session Claude Code's retention removed would keep its part for good.
