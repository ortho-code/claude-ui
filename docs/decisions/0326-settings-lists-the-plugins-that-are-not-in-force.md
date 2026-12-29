# Settings lists the plugins that are not in force

- **Date:** 2026-12-07
- **Area:** [Links](../architecture/sessions.md#links)
- **Partly replaced** by [0427](0427-settings-has-a-block-for-every-plugin.md) on 2026-12-29: a plugin left out says why in its own block, and one switched off has a block too.

## Decision

Settings › Plugins lists every plugin that is not in force, with why in one sentence, and marks its section while it lists any: a plugin whose manifest or script does not read, one whose kind is taken, one whose requirements are not in force, a folder in `plugins/` that is not read as a plugin, and a name in `plugins` in `settings.json` that no plugin has.
The same sentences go to the log, once each time they change, and Settings is told again then, whether or not the plugins in force changed.
A plugin switched off is not listed: that is a choice in `settings.json`, not a mistake.

## Why

Since a plugin is named by its vendor ([0325](0325-a-plugin-is-named-by-its-vendor-and-its-own-name.md)), a plugin folder left where it was stops loading, and the log alone is a place nobody looks; Settings is where `plugins` is changed, so it is where what keeps a plugin out is seen.
One list from one place keeps every reason worded alike, and logging only a change keeps a re-read from repeating them.

## Turned down

- Listing only the folders 0325 stops reading: two answers to one question, why a plugin is not there.
- Listing a plugin switched off too, apart from those left out: it would read as a mistake, and the setting already shows it.
