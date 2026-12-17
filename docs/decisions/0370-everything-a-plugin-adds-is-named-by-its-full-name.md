# Everything a plugin adds is named by its full name

- **Date:** 2026-12-17
- **Area:** [Principles](../principles.md#everything-is-named-by-its-full-name)
- **Replaces in part** [0313](0313-plugins-of-your-own-add-kinds-of-link-and-any-is-switched-off-by-name.md) on a kind's id, [0332](0332-a-plugin-says-what-is-known-of-its-links-and-declares-the-fields-that-read-it.md) on a field's name, [0318](0318-a-plugin-adds-needs-you-types-of-its-own-kinds.md) on a needs-you type's id and [0344](0344-a-plugin-may-carry-needs-you-categories.md) on a category's id: each is named by its plugin's full name and its own id.

## Decision

Everything a plugin adds is named `<vendor>/<name>/<id>`, its plugin's full name and the thing's own id, everywhere it is named: in a query, a view, a layout, the settings and another plugin's code, as a view and a panel type are named already.
The plugins the app ships follow it too, so `has:pr` becomes `has:claude-ui/pull-requests/pr`.
The app's own words, those of the sessions, the agent and the handles, such as `is:running` and `project:`, are the only names without a vendor.
The names plugins added before this rule move to their full names in a later change, each rename with its line in `UPGRADING.md`.

## Why

A name then means the same thing whatever else is installed, and two plugins can never take one name from each other, where a first-come rule leaves a plugin out, or a thing of it, depending on what else is installed.
A plugin with two kinds, or a kind and a field, names each apart under the same prefix.
The renames cost the few people using the app now, and cost more with every plugin written later.
Long names in a typed query are paid back by completion where you type them.

## Turned down

- A short id per plugin, first come first served, such as `pin:any`: it holds only while it happens to be unique.
- `is:` and `has:` with prefixed values only: a field of a plugin's would still be named bare.
- Bare names for the plugins the app ships: a plugin of your own could never replace one under the same names.
