# views/ is deprecated

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

`views/` in the config folder is deprecated now that a plugin carries views ([0338](0338-a-plugin-carries-views.md)): it is still read, with one note on the sessions panel naming the views read from it and how each moves into a plugin; a later release stops reading it.
Nothing moves on its own: the app cannot choose a plugin's vendor, and a view's name changes with the move, so the guide says how, and the release that stops reading the folder says it in `UPGRADING.md`.
The view menu's Open views folder becomes Open plugins folder, where a view of yours goes now.
This replaces [0279](0279-views-of-yours-are-files-in-the-config-folder.md) in part: a view of yours is a file in a plugin of yours, no longer in `views/`.

## Why

A view on its own needs no folder of its own: a plugin of only `views` costs a vendor's folder and a `plugin.json` of a version and a title, so a view has one home and, once the folder goes, the app one reader, as [0336](0336-panel-types-is-deprecated.md) decided for panel types.

## Turned down

- `views/` kept for good, as the simple home for a view on its own: two homes, and two readers, for one thing.
- Moving each file into a plugin with an upgrade step: it needs a vendor the app cannot know.
