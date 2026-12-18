# A plugin declares session fields over its data

- **Date:** 2026-12-18
- **Area:** [Links](../architecture/sessions.md#links)
- **Extends** [0332](0332-a-plugin-says-what-is-known-of-its-links-and-declares-the-fields-that-read-it.md): what it does for a kind's fields over its links, it does for fields over a plugin's part beside each session ([0377](0377-a-plugins-data-per-session-is-kept-by-the-app.md)).

## Decision

A plugin's manifest declares session fields in `sessionFields`, each a value of the query's `is:` or `has:` named by the plugin's full name and the field's own id, `has:acme/jotter/jot`.
Each reads the plugin's part beside a session by a JSON Pointer the plugin gives, and holds where what it names is there and is not `null`, `false` or the empty text; it may let free words search the text there, and may give a pill under Marks that writes its term.
Main and the window register the fields of the plugins in force, the window from what main tells it with the parts, so a view's query naming one is checked and answered whether or not the plugin's code loads; the plugin kit registers a plugin's own fields for its checks.

## Why

The app checks a view's query in main, where no plugin's window code runs, so a field's name has to come from the manifest.
Read by a pointer into the data the window holds from its start, a field holds at the first draw, so rows a view sorts or sections by one do not move once the plugin's code loads.
The app reads only where the pointer says; the rest of the part stays the plugin's.

## Turned down

- Fields declared by name and answered by the plugin's window code: each would hold nothing until that code loaded, so the list would draw without them and again after.
- Text, moment and word fields of a plugin's own now: no plugin needs one yet, and each adds a `kind` without breaking a manifest.
