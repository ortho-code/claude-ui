# The views plugin is the composite of the plugins the app ships

- **Date:** 2026-12-22
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

The views plugin, `claude-ui/views`, carries views that read the other plugins the app ships, naming what each adds by its full name, such as Unfinished floating `is:claude-ui/pins/pinned` and Now's Not now section reading `is:claude-ui/set-aside/set-aside` and sorting by `claude-ui/set-aside/due`; it requires none of them.
Each such name is safe while its plugin is switched off: a field holds of no session ([0379](0379-a-name-of-a-plugin-not-in-force-holds-of-nothing.md)), a mark in `hides` hides nothing ([0384](0384-pins-are-the-plugin-claude-ui-pins.md)), and a sort sorts by activity and says so ([0392](0392-a-plugin-declares-a-sort-and-a-moment-field.md)).
Each view that names a plugin has a check booted with that plugin switched off, read and drawn with no problem: Unfinished with pins off, and Now with pins off and with set aside off.
Someone who wants other views switches the views plugin off and writes their own in a plugin of theirs.

## Why

A new user has no plugin of their own, and gets Now whole out of the box only if the plugin carrying it may read what the other shipped plugins add.
Now is one view read as a whole, what asks for you and what can wait, so splitting its Not now into set aside's own view would split what is read together.
The rules that keep a name of a plugin not in force harmless were already there for queries, `hides` and sorts, so the composite costs a check per view rather than a mechanism.

## Turned down

- Each feature plugin shipping the views of its own concept, set aside a Not now view of its own: Now loses its Not now section, and one view becomes two.
- The opinionated views, such as Now, moving to a personal plugin of each user's, the app shipping plain ones: a new user would start without Now.
- The views plugin requiring the plugins it names: switching one of them off would take every view with it.
