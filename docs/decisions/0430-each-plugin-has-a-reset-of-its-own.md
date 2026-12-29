# Each plugin has a Reset of its own

- **Date:** 2026-12-29
- **Area:** [The config folder](../architecture/config.md#the-config-folder)

## Decision

`plugins` is a setting changed by id, as `needsYou` and `views` are: a plugin that is off, or has an option other than its default, or while it is not in use any option at all, says so in its block with a Reset that puts back its switch and its options together, and empties its entry to `{}` once you save.
Only what differs shows those plugins and the ones not working, and counts each that differs beside the section's other settings.
A name in `plugins` no plugin has gets its Reset under the list, named, and is not said to be wrong once its entry neither switches off nor gives options.

## Why

One Reset under the list emptied `plugins` whole, so putting one plugin back lost what you chose for every other, and which of them are off.

## Turned down

- A Reset of all plugins beside those of each: the loss above, one press away, for something the file does in one edit.
- A Reset per option: a control put back at its default takes the option out of the file already.
