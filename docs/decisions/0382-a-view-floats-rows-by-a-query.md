# A view floats rows by a query

- **Date:** 2026-12-21
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)
- **Partly replaced** by [0384](0384-pins-are-the-plugin-claude-ui-pins.md) on 2026-12-21: Everything floats nothing, and Unfinished floats `is:claude-ui/pins/pinned`, the pins plugin's.

## Decision

A view without sections may name `floats`, a query: in the session list, the rows it holds of come first in each group of a view by project, after each parent and its children where the view nests them, or first in the whole list of a flat one, the rest in the view's order; a `session-view` panel, which draws such a view flat, floats them first in its whole list; a view without it floats nothing.
`views` in `settings.json` changes it as it changes `sort`, and a view with sections has none, each section keeping its own order.
Everything and Unfinished float `is:pinned`, as every view by project floated pins before; Finished floats nothing, since a finished session is put away and its row shows no pin; Recent floats nothing, as before ([0159](0159-pins-are-not-floated-in-recent.md)).

## Why

Which rows rise was the list's own rule, read from the pins the app kept, so no plugin could keep pins and no view could float anything else.
A query says it the way a view already says which rows it holds and which section takes them, and a term naming what a plugin not in force adds holds of no session, its negation of every one ([0379](0379-a-name-of-a-plugin-not-in-force-holds-of-nothing.md)), so the view still reads and draws rather than failing.

## Turned down

- A plugin giving a precedence the list applies in every view: it would float pins in Recent too, and no view could choose otherwise.
- Floating pins in Finished as before: a pin made before the finish would order rows whose pin is no longer shown.
