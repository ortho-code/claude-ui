# A plugin's actions come in the order it registers them

- **Date:** 2026-12-22
- **Partly replaced** by [0413](0413-a-plugins-item-names-the-items-it-goes-before.md) on 2026-12-23: an item that names the items it goes before goes there.
- **Replaces in part** [0371](0371-a-plugin-adds-actions-to-a-sessions-menu-in-named-places.md): a plugin's own items in a place no longer go by their full names.
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)

## Decision

In each place of a session's menu, and in the bar of selecting several and a close's toast, the plugins' items still come after the app's own, the plugins in the order of their full names, `<vendor>/<name>`, and each plugin's items in the order its window code registered them.
`sessionActions` in the settings still moves and hides any of them by its full name ([0374](0374-you-can-reshape-a-sessions-actions.md)).

## Why

A plugin with two items in one place decides which reads first, as set aside puts Set aside… before Clear set aside; by their full names, an item's id, which is also how `sessionActions` and the usage record name it, decided its place in the menu.
Plugins among each other stay in the order of their names, since the order they load in is not fixed and a menu used many times a day should not change between launches.

## Turned down

- An order field in the manifest: actions are registered in code, so the order of registering already says it.
- Ids chosen to sort right, such as renaming `clear` so it comes after `set-aside`: an id would say two things, and the record names it as the plugin's act.
