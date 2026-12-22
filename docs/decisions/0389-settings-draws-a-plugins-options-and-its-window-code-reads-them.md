# Settings draws a plugin's options, and its window code reads them

- **Date:** 2026-12-22
- **Area:** [Options](../plugins.md#options)

## Decision

Settings › Plugins draws, for each plugin in force, a control for every option it declares of a kind it can draw: a switch for an `on-off`, a dropdown for a `choice`, and a field for a `text` and for a `list` of texts, its items written with a comma between them; a `number`, `path`, `duration` and a `list` of objects stay for `settings.json` by hand.
A control put back at the option's default, or a field left empty, takes the option out of `settings.json`, as a setting at its default is never written.
A plugin's window code reads its options with `app.options` (window API 1.8): `get()` gives each declared option as the settings give it, else at its default, an option given wrong left out on its own as its script's is, and `watch(listener)` hears a change of those values; both throw in a window of the plugin's own, which holds no settings.

## Why

A plugin whose window code does the work, such as one moving a feature out of the app with settings of its own, needs its options where its code runs and where its user changes them, not only in a script's variables and in a file edited by hand.
One check, the one main hands the script's options by, decides what window code reads, so a value is used or left out alike in both.

## Turned down

- Only `on-off` in Settings, the rest by hand: a plugin taking over settings the app drew would make them harder to change.
- A check of a value that its kind cannot express, such as a list whose items must read as moments, run by Settings before it saves: a declared check is additive later; until then the plugin says such a problem itself, and uses its default.
- Handing window code the options as the texts a script gets: window code reads values, and a list or a number would have to be parsed back.
