# A plugin carries views

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

A plugin carries views of the session list: each file its `plugin.json` lists in `views`, a path inside the plugin, written as a view in `views/` is.
A view is named after its plugin and the file's own `id`, `<vendor>/<plugin>/<id>`, whatever path the file has, and that `id` is lowercase letters, digits, hyphens and underscores.
Its views go with it: while it is not in force, a panel naming one of them says why where the view would be; one nobody names is not listed, since only the plugins in force hand their views to the session list.

## Why

Everything one tool adds then sits in one folder, shared by copying it and switched off as one, as its links, needs-you types and panel types already do.
A name led by the plugin's own cannot meet another plugin's view or one of yours, whatever else is installed, as a plugin's panel type's cannot.
The name comes from the file's `id`, not its path, so a plugin's maker lays its files out as they like.

## Turned down

- The bare `id`, a clash with another view refused: which view a layout gets would depend on what else is installed.
- The view named after its file's path: moving a file inside the plugin would rename it in every layout.
- A view of a plugin not in force left out quietly where a panel names it: a missing view reads as a broken layout.
- A query naming a kind of a plugin not in force read as matching nothing: a guess shown as an answer.
