# views in settings changes a plugin's view

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

`views` in settings.json changes a view of a plugin in force by its full id, `<vendor>/<plugin>/<id>`, field by field and section by section, as it changes the app's own ([0277](0277-views-ship-as-files-and-are-changed-by-id.md)); an entry for a view no plugin in force has is left out on its own and named under Views in Settings, the other entries used ([0319](0319-a-setting-changed-by-id-uses-every-entry-that-reads.md)).
A view in the config folder's `views/` is not changed this way: it is a file of yours, edited where it is.
The view card and Settings › Views say a plugin's view is changed, as they say it of the app's.

## Why

A view the app ships inside a plugin sits inside the app, where nobody edits it, so without this its fields, such as the review's days, could not be changed once it moves into a plugin; one rule for every shipped view also matches `needsYou`, which already changes a plugin's needs-you types by their id.

## Turned down

- Only the views of the plugins the app ships: a rule about where a plugin's folder sits, for nothing a user gains.
- Changing the views in `views/` too: two places to change one file of yours.
