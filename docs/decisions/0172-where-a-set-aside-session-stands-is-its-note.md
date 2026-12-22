# Where a set-aside session stands is its note

- **Date:** 2026-11-05
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)
- **Partly replaced** by [0381](0381-notes-are-the-plugin-claude-ui-notes.md) on 2026-12-21: the dialog holds the note only while the notes plugin is in force.
- **Partly replaced** by [0394](0394-set-aside-is-the-plugin-claude-ui-set-aside.md) on 2026-12-22: the dialog is the set-aside plugin's, which reads and writes the note through what the notes plugin offers a plugin that recommends it.

## Decision

Where a set-aside session stands is the session's note, not a line of the mark's own.

## Why

The mark goes the moment its day comes, so a line kept on it would be gone exactly when you come back to read it.
The note stays, through Clear set aside, a prompt there and the day coming, to be read when the session is picked up.
Notes are used without setting aside too, so the note could not become the mark's line without losing those.

## Turned down

- A line of the mark's own: a second text per session that goes when it is wanted.
- Carrying the line into the reminder's reason: a third place for it.
