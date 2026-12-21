# A plugin marks a session

- **Date:** 2026-12-21
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)
- **Partly replaced** by [0383](0383-a-plugins-mark-may-be-a-button-at-the-rows-end.md) on 2026-12-21: a mark saying `at: "end"` is a button at the row's end, before its menu.
- **Replaces in part** [0213](0213-a-panel-row-shows-its-sessions-note-mark.md): a panel's row naming a session draws every plugin's marks of it beside the note mark, not the note mark alone.

## Decision

A plugin's window code registers a mark with `app.marks`, since the window API's 1.4, and whatever draws a session asks every mark what it says of that session on its surface: the session list's row, which draws the marks at the end of the line under its title where the note's mark sits, its tab, among the tab's own marks, and a panel's row naming it, beside the note mark.
A mark is an icon with its words on hover, pressable where its plugin gives a press, classed by its full name as a kind's mark is; it may add a line to the row's tooltip and to the menu's header on any surface, with or without a mark there.
The manifest lists its marks' ids in `marks`, so a section's `hides` names a plugin's mark by full name and is checked before any code loads; the look of a mark and what it says stay the plugin's code.

## Why

Notes, pins and set aside each draw a mark on a session, and each is to become a plugin; drawn by the app's handle rather than by the session list, a list or tab bar of anyone's draws them, which is how plugins meet without requiring each other ([0356](0356-plugins-stand-apart-where-they-can.md)).
Asked with the surface from the first minor, a plugin decides where its mark shows; asking a new surface later would put a mark where its plugin never chose.
A section's `hides` keeps failing on a name that names nothing, which a list of ids in the manifest allows without a declared form for the mark itself.

## Turned down

- `hides` taking any full name of a plugin in force unchecked: a misspelt mark would hide nothing and say nothing.
- Marks among the kinds' marks at the row's end: the note's mark would move from the line under the title.
- Drawing on the tab later: a plugin's mark would appear on tabs the day the tab bar began to ask.
