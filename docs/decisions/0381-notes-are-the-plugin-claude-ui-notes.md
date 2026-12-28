# Notes are the plugin `claude-ui/notes`

- **Date:** 2026-12-21
- **Area:** [Plugins the app ships](../guide/shipped-plugins.md)
- **Replaces in part** [0172](0172-where-a-set-aside-session-stands-is-its-note.md): Set aside… holds the session's note as where it stands only while the notes plugin is in force, and no line otherwise.
- **Replaces in part** [0213](0213-a-panel-row-shows-its-sessions-note-mark.md): a panel's row draws the note's mark as one of the plugins' marks, not as a mark of the app's own.
- **Partly replaced** by [0420](0420-a-plugins-panel-has-a-host-of-its-own.md) on 2026-12-28: the panel host has no `editNote`, and a session it names no `note`.

## Decision

A note on a session is the plugin `claude-ui/notes`, which the app ships, switched off by its name in `plugins`: its window code keeps the note beside the session as `{ "text": … }`, draws its mark through `app.marks`, adds Add note… and Edit note… to the end of the menu's `organise` place through `app.actions`, and asks for the note in the app's prompt; its manifest declares the session field `note`, which gives `has:claude-ui/notes/note`, the note's words to a free word, and the Noted pill.
What the app kept of notes moves once at the first launch: the notes in `meta.json` into the plugin's parts, left in `meta.json` as they were, and `has:note`, `note` in a section's `hides` and in `sessionActions` renamed to `claude-ui/notes/note` where the app keeps them, only where a query, `hides` or `sessionActions` names it, so a plugin's own kind or needs-you type with the id `note` keeps it; a view file of yours naming the bare name is a problem, naming the full one while the plugin is in force, with no grace period.
Two things of the app's reach the note through what the plugin's `activate` answers, each until it moves: Set aside…'s line of where a session stands, until set aside is a plugin, and the panel host's `editNote` and a named session's `note`, which window API 1 keeps until its next major.

## Why

Notes were the first of the app's own features whose every part a plugin's handles could hold, a part beside each session, a session field, a mark, a menu item and a prompt, and moving it proves those handles on a feature people use.
Set aside… is the app's still, and its line is the note, so the app asks the plugin for it rather than keep a copy; a plugin that requires another would do the same with `app.required`.
A switched-off plugin's names hold of nothing, so a view naming the note shows its section empty with a line saying why rather than failing.

## Turned down

- The app keeping notes and only offering them to plugins: a note would stay the one feature no one could replace or switch off.
- A grace period that reads `has:note` as the full name: the app keeps no bare name of a plugin's anywhere else, and the problem names what to write.
- Set aside… writing a note of its own: two notes on one session that drift apart.
