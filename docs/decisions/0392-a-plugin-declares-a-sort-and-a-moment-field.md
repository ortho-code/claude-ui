# A plugin declares a sort and a moment field

- **Date:** 2026-12-22
- **Area:** [A sort](../plugins.md#a-sort)
- **Extends** [0378](0378-a-plugin-declares-session-fields-over-its-data.md): beside `is` and `has` values, a session field may be a moment, and a plugin may order sessions by one.

## Decision

A plugin's session field may be of kind `moment`: a field of the query of its own, named by its full name, which reads a moment from the plugin's part as `active:` reads the last activity.
A plugin may declare sorts in its manifest's `sorts`, each over its own session fields: the sessions its `within` field holds of first, then the rest, within each by its `by` moment, the soonest first and those without one after, ties by the newest reason they need you for, then the id; a view's section names one by its full name.
The app's own `due` is the same order over the app's set-aside mark, built by the same code.
A section, or a view without sections that is not grouped by project, naming a sort of a plugin not in force sorts by when each session was last worked on, and says so where a query's name of such a plugin says it ([0379](0379-a-name-of-a-plugin-not-in-force-holds-of-nothing.md)).
A plugin's mark may also give a `stateLine`, a line among the row's states in a section listing them (window API 1.8).

## Why

A plugin that keeps a moment beside a session, as setting a session aside keeps its day, needs a query to ask about it and a view to order by it, and a shipped view naming its sort must still read while the plugin is switched off.
Declared rather than answered by code, so the order holds from the window's first draw and a view's check knows the sort's name before any plugin code loads.

## Turned down

- A sort answered by window code: rows would move once the code loaded, and a view's check in main could not know its name.
- Any session field sortable by name, with no declared sort: `due` puts the sessions set aside "whenever" between the dated ones and the rest, which a moment alone does not say.
- A section naming a sort of a plugin not in force being a problem: a shipped view would break whenever that plugin is off.
