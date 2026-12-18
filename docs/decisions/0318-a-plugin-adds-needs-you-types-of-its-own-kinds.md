# A plugin adds needs-you types of its own kinds

- **Date:** 2026-12-06
- **Partly replaced** by [0333](0333-a-plugins-manifest-names-every-file-the-app-reads-of-it.md) on 2026-12-08: a plugin's needs-you types are the files its `plugin.json` lists in `needsYou`, not every file in a `needs-you/` folder.
- **Partly replaced** by [0344](0344-a-plugin-may-carry-needs-you-categories.md) on 2026-12-09: a plugin may carry needs-you categories of its own, which this record turned down below.
- **Partly replaced** by [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) on 2026-12-17: a needs-you type is named by its plugin's full name and its own id.
- **Partly replaced** by [0376](0376-needs-you-types-and-categories-are-named-by-their-plugins-full-name.md) on 2026-12-18: a plugin's type may have an own id another type has, the app's or another plugin's.
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)

## Decision

A plugin ships needs-you types in a `needs-you/` folder of its own, the same files the app ships its types in: types only, each of one of the plugin's own kinds, with roles among those the kind declares where it declares any, in one of the app's categories, under an id no type before it has.
They join the app's types while the plugin is in force, and `needsYou` in the settings changes and switches them off by their id as it does the app's.
A type may say `says`, the words a session's line gives the reason in after its link.
One runner marks for every kind: after each answer from GitHub, and whenever a plugin's links or what it knows of them change; a kind whose types have seen nothing yet has a first look of its own, which marks what already matches on the sessions with a tab or set aside, as the first look ever does.
A session's reason of a type the app does not know now is kept, so a plugin switched off and on again finds its sessions' reasons where they were.
An entry in `needsYou` for a type of a plugin that is not in force names a type there is not, and is a mistake as any such entry is: the plugin is switched off as a whole, so its entries are yours to remove too.

## Why

A kind's types decide when its links need you, and the plugin that declares the kind's fields is the one that knows which of their values do; with types as files, a plugin's are read, checked and overridden by the rules the app's already are, and the PR types can move into a plugin later unchanged.
A first look per kind keeps a plugin put in while the app has run for months from marking nothing for what already waits on you, and from marking it again later as if it had just started.

## Turned down

- Types declared inside `plugin.json`: a second form of the same thing, which the settings' overrides and Settings' list would have to read too.
- Categories of a plugin's own: the categories are the order Now shows and the strength order ranks, which are yours to set; a plugin places its types in them.
- Reading the types of plugins that are off, so an entry for one is known and only not applied: it would hide that the entry no longer does anything.
- Ignoring an entry for an id there is not, with a note: a misspelt id would then pass unnoticed too.
- A runner per kind: what the types saw is one record, and two runners writing it would each overwrite the other's.
