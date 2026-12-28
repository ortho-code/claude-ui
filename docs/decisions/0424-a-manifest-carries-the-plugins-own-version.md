# A manifest carries the plugin's own version

- **Date:** 2026-12-28
- **Area:** [The manifest](../plugins.md#the-manifest)

## Decision

`version` in a `plugin.json` is the plugin's own version, a text of three numbers that `-` or `+` and then letters, digits, dots, dashes or pluses may follow, and it is required; the number of the file's shape is `format`.
A manifest may give a `description` and an `author`, each a text.
A manifest without `format` whose `version` is a number is refused with one sentence naming both changes.
Each plugin the app ships carries the app's version there too, as [0331](0331-the-shipped-plugins-carry-the-apps-version.md) has it for its `package.json`, and the same description in both files.
`panel.json`, the records and what a script prints keep `version` for their shape.

## Why

Whoever has a plugin from somebody else needs to tell which one it is, and `version` is the word for that everywhere else a package is described.
A required version can become optional later without breaking a plugin, and a stricter form can be loosened; neither works the other way round.
No release has read a `plugin.json`, so the word could still change hands, where releases have read `panel.json`.

## Turned down

- The plugin's version under another name, `version` staying the shape's: everyone writing a plugin would have to learn that the obvious word means something else.
- Any text as a version: two of them could not be compared, should the app or a list of plugins ever need to.
- Reading the shipped plugins' version and description from `package.json`: a plugin of one's own need not have one, so the app would read them in two ways.
- An `author` with a name and an address: nothing uses an address yet, and it can join as a field of its own.
