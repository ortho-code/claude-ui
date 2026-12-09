# Views ship as files and are changed by id in settings.json

- **Date:** 2026-11-28
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)
- **Partly replaced** by [0284](0284-the-sessions-panel-lists-its-views.md) on 2026-11-29: a view has no place among the views and is not switched off; the sessions panel lists which it shows.
- **Partly replaced** by [0319](0319-a-setting-changed-by-id-uses-every-entry-that-reads.md) on 2026-12-07: a change that cannot be used whole leaves out only its entries with a mistake, and the others are used.
- **Partly replaced** by [0349](0349-the-apps-views-are-a-plugin-it-ships.md) on 2026-12-09: of the views, the app ships only Everything as its own; the others are the views plugin's.

## Decision

The views the app ships, Everything, Recent, Finished, Review and Now, are files, one each in `bundled/views/`, written as a person's own would be: an id, a name, a query, a place among the views, and either a layout by project or flat with an order, or sections, each with its own order.
`views` in `settings.json` changes one by its id, field by field, or switches it off with `"enabled": false`, by the same rule `needsYou` changes a needs-you type, and a view's sections by each one's id the same way, one level down; a section can be changed, not added or taken away.
A change that cannot be used whole is not used at all, and Settings says why under Views, in Sessions, which lists the views in force with what was changed and a Reset per view.
The review's numbers of days are its view's queries, so they are changed there; Keep's words name no number of days.
A view with sections has no layout or order of its own, since each section has its own.
Until the session list draws views, only the review and Now draw from them; a change to Everything, Recent or Finished shows in Settings alone.

## Why

A view the app ships has to be one a person could have written, so it can be read, changed, switched off and in time copied (the principle You can shape it).
Changing a field by id, rather than copying a whole view, keeps a later version's change to every field left alone, and merging sections by their id keeps that for a view's sections too, as it does for its own fields.
Keep's number of days read from code would go wrong the moment the review's query was changed.

## Turned down

- `sections` replaced whole by a change: simpler, but a later version's change to any section would no longer arrive for a view whose sections were touched.
- Keep's days read back out of the review's query: a derivation from text a person can write in ways it cannot read.
- A copy of the view files in the window's code, so the review and Now draw before main answers at launch: two copies to keep in step, for a moment at launch, which the needs-you types already live with.
- `sort` and `groupBy` on a view with sections: they would never be used.
