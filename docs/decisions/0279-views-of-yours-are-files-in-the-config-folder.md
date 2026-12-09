# Views of yours are files in the config folder

- **Date:** 2026-11-28
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)
- **Partly replaced** by [0284](0284-the-sessions-panel-lists-its-views.md) on 2026-11-29: a view of yours has no `order` or `enabled`; it comes after the app's, by id, and the sessions panel lists which it shows.
- **Partly replaced** by [0339](0339-views-is-deprecated.md) on 2026-12-09: `views/` is deprecated, a view of yours' home being a plugin.

## Decision

A view of your own is a `.jsonc` file in the config folder's `views/`, one view each, written as the app's own views are and checked by the same rules: they are read afresh with the settings and whenever that folder changes, and take their place among the app's views by their `order`.
A file that does not parse, has a mistake, shares an id with another, or has an id the app ships is left out, and Settings → Sessions names it under Views, as the log does; a view the app ships is changed with `views` in `settings.json`, never by a file of the same id.
A `session-view` panel shows any view in force by its id in `show`, one without sections as its rows under no heading; an id no view has, or one switched off, is said in the panel.
Only a panel showing Now counts on its rail icon, and one showing another view is titled by that view's id unless its layout entry gives it a title.
A view of yours is switched off by its own `enabled`, not by `views` in `settings.json`, which changes only what the app ships.

## Why

The config folder is where everything a person writes or shares lives, so a view of theirs belongs there beside their panel types, and a colleague's view arrives by copying a file.
Reading them with the settings checks their queries by the same fields as the app's views and the `views` changes, so every view in force is held to one set of rules in one place.
A file with an id the app ships would be a second way to change a shipped view, which `views` in `settings.json` already is, and would hide a later version's changes to it.

## Turned down

- A view of yours replacing the shipped one of the same id: a second way to change it, and the shipped one's later changes lost.
- Checking `show` against a fixed list when the layout is read: the views come from main after the layout, and a list fixed there would refuse a view of yours.
- Your views written into `settings.json`: a view is shared as a file, and the settings file stays one of settings.
