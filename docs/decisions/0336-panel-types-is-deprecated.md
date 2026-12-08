# panel-types/ is deprecated

- **Date:** 2026-12-08
- **Area:** [Types from the config folder](../architecture/panels.md#types-from-the-config-folder)

## Decision

`panel-types/` is deprecated now that a plugin carries panel types ([0335](0335-a-plugin-carries-panel-types.md)): it is still read, and its types still run through your login shell, with one note under the window naming the types read from it and where each goes instead; a later release stops reading it.
Nothing moves on its own: the app cannot choose a plugin's vendor, and a type's name in the layout changes with the move, so [Panel types of your own](../panel-types.md#moving-a-type-into-a-plugin) says how, and the release that stops reading the folder says it in `UPGRADING.md`.

## Why

A panel on its own needs no folder of its own: a plugin of only `panels` costs a vendor's folder and a `plugin.json` of a version and a title, so a panel type has one home and, once the folder goes, the app one reader.

## Turned down

- `panel-types/` kept for good, as the simple home for a panel on its own: two homes, and two readers, for one thing.
- Each folder in it read as a plugin of one panel, switched off by name: a switch nobody needs, since a layout entry places a panel or hides it already.
- Moving each folder into a plugin with an upgrade step: it needs a vendor the app cannot know.
