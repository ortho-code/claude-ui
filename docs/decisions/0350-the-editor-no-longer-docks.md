# The Editor no longer docks

- **Date:** 2026-12-09
- **Area:** [The Editor](../architecture/panels.md#the-editor)
- **Replaces in part** [0245](0245-the-editor-opens-as-a-drawer-or-docks.md): the Editor opens as a drawer only, with no Dock.
- **Replaces in part** [0274](0274-opening-a-file-brings-the-editor-into-view.md): a file opened brings the terminal area the drawer stands in into view, and there is no docked Editor panel to bring.

## Decision

The Editor opens in the drawer over the terminal area, fills the window from the drawer's Full screen button ([0307](0307-the-drawer-fills-the-window-as-a-panel-does.md)), or moves a file to an Editor window of its own ([0315](0315-an-editor-window-holds-tabs.md)); it never sits in a panel of the layout.
The `editor` panel type goes, with Dock and Undock and the docked state the window kept.
A layout entry of type `editor` is still read for one release: it places nothing, and the layout says under the window that the Editor no longer docks and the entry can go.
The default layout is the sidebar and the terminal area alone again.

## Why

The Editor is to become a plugin the app ships, and a plugin's panel type cannot be added to a layout that leaves it out, which is how the app placed the Editor panel; keeping the dock would have meant giving plugins that ability first.
Full screen and Editor windows already cover what docking was for: reading a file at a good width, and keeping it in sight beside claude while the session works.
What is lost is the Editor beside the terminal in the same window with the keys going on to claude, which a window of its own beside the main one gives instead.

## Turned down

- Keeping the dock and letting a plugin's panel type be added beside another: an ability built for one case, the Editor, before a second wants it.
- Dropping the `editor` type at once, so a layout naming it shows an unknown type: every layout that names it would show a mistake on the update, for an entry that only needs taking out.
- Docking could come back when the layout can be edited from the app, which is when adding a panel to a group from the window is built.
