# The history no longer docks

- **Date:** 2026-12-21
- **Area:** [Opening it, and getting out](../architecture/history.md#opening-it-and-getting-out)
- **Replaces** [0246](0246-the-history-docks-beside-the-terminal.md): the history opens in the drawer over the tab's terminal, or over the pane of a cold tab, and never in a column beside the terminal.

## Decision

The history's head has no Dock or Undock, and the column beside the terminal, its divider and the width kept for it go.
Opening the history takes the keys, Esc and Back to live leave it, and ↓ past the last request goes back to live, as in the drawer before.
A docked state an older build kept in `meta.json` is not read, and the next write of `meta.json` drops it.

## Why

The history is to become a plugin the app ships, drawn in places the terminal area offers any plugin; a dock column would be one more such place, with its width, its divider and its keys that stay with claude, for one viewer.
The Editor dropped its Dock before its own move into a plugin, for a like reason: no place built for plugins for one case ahead of the move ([0350](0350-the-editor-no-longer-docks.md)).
What is lost is reading back while typing to claude in the same window.

## Turned down

- Keeping the dock and offering the column to plugins as part of the session view: a place built for one viewer before a second wants it.
- Fixing the dock first and moving it with the history: work on a place that the move would have to carry across the plugin boundary.
