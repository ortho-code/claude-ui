# A check names the grouping and the nesting it needs

- **Date:** 2026-12-29
- **Area:** [The window's checks](../architecture/build-and-checks.md#the-windows-checks)

## Decision

The groups and the parents plugins are not in use in a window check unless it boots them.
A check of what the app, or another plugin, does with groups or nested sessions uses two stand-in plugins of the plugin kit, `acme/shelves` with a grouping and `acme/threads` with a nesting, and what the two plugins themselves do is checked in their own folders, on their own data.
The checks that hold the shipped plugins' items to their places among each other's (`test/renderer/plugins/shipped-order.spec.ts`) boot them by name; unit tests still name them, such as those of the settings' defaults and of the moves of what an older build kept.
The Editor, the Explorer, the history and the tabs stay in use in every window check that does not switch them off.

## Why

The app draws any plugin's grouping and nesting, so a check that leaned on the shipped ones could not tell the app's behaviour from theirs, and arranged their data through fields of the fixture no plugin outside the app has.
Three checks that a shipped plugin steps aside for another's grouping or nesting passed with that plugin gone, so they belong beside it, where it is booted.

## Turned down

- Reading the shipped neighbour in a plugin's checks, as the views plugin's checks do with the pins: cheaper, but a change to one plugin then breaks another's checks.
- Taking the tabs out of every check too: most of the app's checks open their sessions in tabs, and the tab bar has no stand-in.
