# A plugin's views come in its manifest's order

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

Where a sessions panel's `views` names none of its own, the view menu offers the views of the plugins the app ships first, then the app's in the order it ships them, then those in the config folder's `views/` by id, then the other plugins', by plugin name; each plugin's views come in the order its `plugin.json` lists them in `views`.
A panel's `views` option still sets an order of its own.

## Why

A plugin's author chooses the order of its views as the app chooses its own: by id, the views a plugin ships as a set, such as the app's own once they are a plugin, would come in an order nobody chose.
The plugins the app ships come first so that the views it offers by default lead, as they do today.

## Turned down

- Every view by id: the first view offered is also the one a list shows where nothing is picked, which would then be whichever id sorts first.
- The plugins of your own before the app's: a plugin added for one view would change what every list opens on.
