# A plugin may carry needs-you categories

- **Date:** 2026-12-09
- **Replaces in part** [0318](0318-a-plugin-adds-needs-you-types-of-its-own-kinds.md), which turned down categories of a plugin's own.
- **Partly replaced** by [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) on 2026-12-17: a category is named by its plugin's full name and its own id.
- **Partly replaced** by [0376](0376-needs-you-types-and-categories-are-named-by-their-plugins-full-name.md) on 2026-12-18: a plugin's category may have an own id another category has, and is named after its plugin, which this record turned down.
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)

## Decision

The files a plugin's `needsYou` lists may hold categories as well as types, written as the app's are, each with an id no category of the app or of a plugin read before has.
Every plugin's categories are placed among the app's, by their order, before any plugin's types are read, so a type may file under another plugin's category; while that plugin is not in force, such a type is left out and logged.
A plugin's category goes with its plugin, and `needsYou`, `looks` and `strength` in settings.json name it by its id, as they do the app's.

## Why

A heading named for one tool belongs with that tool: Ready to merge is about pull requests, and should go when the pull-requests plugin is switched off rather than stay as a heading nothing can mark.
The order and the ranking stay yours, since `needsYou` changes a plugin's category's `order` and `strength` places it, as it does the app's.

## Turned down

- A plugin's category named after its plugin, as a view is: a type's id is bare, and the category a type files under reads best the same way; a clash is refused and logged.
- Types of one plugin only under its own or the app's categories: a plugin that requires another could not file under the heading the other set up for the same kind of work.
