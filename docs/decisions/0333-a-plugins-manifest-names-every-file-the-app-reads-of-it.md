# A plugin's manifest names every file the app reads of it

- **Date:** 2026-12-08
- **Area:** [Plugins of your own](../plugins.md#a-plugins-folder)

## Decision

`plugin.json` leads: the app reads of a plugin what its manifest names and nothing else, each file or folder by its path inside the plugin's folder, never climbing out of it with `..` nor absolute, as `links.run` already was.
Its needs-you types are the files `needsYou` lists, in place of every file in a `needs-you/` folder, so a plugin is laid out as its maker likes.
A listed file that is not there or does not parse is left out and logged, the plugin's other types kept, as a file that did not parse was before.
The parts a plugin carries later are named the same way.

## Why

What a plugin adds, and whether it adds anything at all, is then read from its manifest rather than guessed from which folders happen to exist, and a half-made file beside the others is not taken up by accident.
And no layout is forced on a plugin's maker: a plugin of one type, or one keeping its files by topic, is written as it reads best.

## Turned down

- Folders of a known name the app reads whole, `needs-you/` as before: the guess this replaces, and a layout every maker has to follow.
- A list of names inside a fixed folder: a second place to keep in step without freeing the layout.
- An include, or a field naming the file that holds its value, so a manifest can be split: not needed at today's sizes, and kept for when one grows too big.
