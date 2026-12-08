# A plugin carries panel types

- **Date:** 2026-12-08
- **Area:** [Types from the config folder](../architecture/panels.md#types-from-the-config-folder)

## Decision

A plugin carries panel types: each folder its `plugin.json` lists in `panels`, a path inside the plugin holding a `panel.json` written as for `panel-types/`, `.` for the plugin's own folder.
The layout names one after the plugin and its folder, `<vendor>/<plugin>/<folder>`, so two entries of one plugin ending in a folder of one name are a mistake in its manifest.
A plugin may carry panel types alone, with no links; a plugin carrying neither is a mistake in its manifest.
Its types go with it: while it is switched off or left out, a panel of one says why where it would be.
Its type's script shares the plugin's data folder with its links script, and options stay apart, the type's set per layout entry as any type's are.

## Why

Everything one tool adds, its links, its needs-you types and its panels, then sits in one folder, shared by copying it and switched off as one.
A name led by the plugin's own cannot meet another plugin's or a type of `panel-types/`, whatever else is installed, and adding a second type never renames the first.
The shared data folder lets a panel and a links script share what one of them asked a service, the next case to need it; shared options can be added later without breaking a manifest.

## Turned down

- The plugin's name alone for a plugin of one type: adding a second type would rename the first in every layout.
- The bare folder name, a clash refused: which type a layout gets would depend on what else is installed.
- The panels declared whole inside `plugin.json`: `panel.json`'s fields in a second shape.
- A panel of a plugin not in force left out of its group: a missing panel reads as a broken layout.
