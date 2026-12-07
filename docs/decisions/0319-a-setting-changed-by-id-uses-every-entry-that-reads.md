# A setting changed by id uses every entry that reads

- **Date:** 2026-12-07
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)

## Decision

`needsYou` and `views` in `settings.json`, the settings that change what the app ships by id, are applied entry by entry: an entry with a mistake is left out whole, what it names stays as the app ships it, and Settings names it in its section; every other entry is used.
An entry is one id's change, its sections included for a view, so a section with a mistake leaves out its view's entry.
The setting itself stays in force, so a save in Settings edits it entry by entry and leaves the text of an entry left out as it is.
Every other setting is still used whole or not at all, the set-aside choices, the strength order and the looks included.

## Why

The entries of a setting changed by id stand apart, each naming its own id, so one with a mistake says nothing about the others; leaving them all out for one turned every change you made off at once, as when a plugin switched off leaves its types' entries naming nothing.
0168 turned down using the choices that read because a save would write the list back without the others; a setting changed by id is saved entry by entry, so an entry left out keeps its text.

## Turned down

- Keeping the whole setting unused for one mistake: one mistyped id or one plugin switched off sets aside every change.
- Leaving out only the field with the mistake, the rest of its entry used: an entry is one change you made to one thing, and half of it in force is a state you never wrote.
- The same for the set-aside choices, the strength order and the looks: each is one list or one order read as a whole, which a save writes back whole.
