# A look or place naming nothing in force costs only itself

- **Date:** 2026-12-09
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)

## Decision

An entry of `looks` or `strength` in settings.json that names a needs-you category or type not in force is no mistake of the whole setting: that entry is not used, or for a look that looks like such an id, takes the rest from `needs-you`'s, and Settings names it in its Appearance section; every other entry stands.
The value in force keeps the entry, so it is used again the moment a category or type with that id is back.
A mistake in the setting's own shape, a status or `needs-you` missing from the order, or a look for Your turn still leaves the whole setting unused, as before.

## Why

Which categories and types there are is the plugins' and `needsYou`'s to say, so an id that names nothing now may name something after a plugin is switched on again: switching off a plugin whose type you gave a look took every look you had with it.
`needsYou` already leaves out each entry on its own; the looks and the order now do the same.

## Turned down

- A misspelt id still failing the whole setting: the app cannot tell a misspelling from a plugin switched off, and both are named either way.
