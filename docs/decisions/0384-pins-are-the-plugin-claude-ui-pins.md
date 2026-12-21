# Pins are the plugin `claude-ui/pins`

- **Date:** 2026-12-21
- **Area:** [Plugins the app ships](../guide/shipped-plugins.md)
- **Replaces in part** [0382](0382-a-view-floats-rows-by-a-query.md): Everything floats nothing, and Unfinished floats `is:claude-ui/pins/pinned`.
- **Replaces in part** [0383](0383-a-plugins-mark-may-be-a-button-at-the-rows-end.md): a finished session's row draws no plugin's button at its end.

## Decision

Pinning a session is the plugin `claude-ui/pins`, which the app ships, switched off by its name in `plugins`: its window code keeps a pin beside the session as `true`, draws its star at the end of a session's row, in the session list or a panel showing a view, through `app.marks`, outlined or filled by what the mark says, and adds Pin in list and Unpin to the menu's `organise` place, after the app's own items among the plugins' by full name, through `app.actions`; its manifest declares the session field `pinned`, which gives `is:claude-ui/pins/pinned` and the Pinned pill.
Unfinished, of the views plugin, floats `is:claude-ui/pins/pinned`, and Now's sections hide `claude-ui/pins/pin`; Everything, the app's own view, floats nothing, since the app's own code names no plugin's field.
A finished session's row draws no plugin's button at its end, since that end is the app's Reopen and Delete; a section's `hides` may name the mark of a plugin not in force, which hides nothing, as a query's name of one holds of nothing ([0379](0379-a-name-of-a-plugin-not-in-force-holds-of-nothing.md)).
What the app kept of pins moves once at the first launch: the pins in `meta.json` into the plugin's parts, left in `meta.json` as they were, and `is:pinned`, `pin` in a section's `hides` and in `sessionActions` renamed to `claude-ui/pins/pinned` and `claude-ui/pins/pin` where the app keeps them, a view's `floats` among them; a view file of yours naming the bare name is a problem, a query's naming the full one while the plugin is in force and a `hides`' listing the marks there are by their full names.

## Why

Pinning only orders and marks the list, so every part of it fits the handles a plugin has: a part beside each session, a session field, a mark at the row's end and a menu item; the order it gave is a view's `floats`, which a view of yours can name or leave out.
Everything names no plugin, so a pin floats where a view asks for it and the app holds no word of the plugin's.

## Turned down

- Everything naming the pins plugin's field as an exception the app's code keeps: the one place the core would lean on a plugin it ships.
- The pins plugin telling whether a session is finished, through a field of what a plugin knows of a session: finishing is to become a plugin of its own, and a field the window API carried for it would have to go again.
- The views plugin requiring the pins plugin: switching pins off would take the views with it.
