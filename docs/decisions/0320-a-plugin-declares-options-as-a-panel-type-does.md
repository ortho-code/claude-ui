# A plugin declares options as a panel type does

- **Date:** 2026-12-07
- **Area:** [Links](../architecture/sessions.md#links)
- **Partly replaced** by [0321](0321-an-option-may-declare-its-default-and-an-on-off-must.md) on 2026-12-07: an option may declare its default, and an on-off must, which the script is handed in place of an option not given.

## Decision

A plugin declares settings of its own in `options` in `plugin.json`, each by `name` and `kind` exactly as a panel type declares its options, checked by the same checker, and its script gets each one given as `CLAUDE_UI_OPTION_<NAME>`, as a panel type's script does.
Two kinds join `text` and `list` for both: `on-off`, handed as `true` or `false`, and `number`.
`plugins` in `settings.json` gives a plugin's options under its name, beside `enabled`; each option is used or left out on its own, as each entry of a setting changed by id is ([0319](0319-a-setting-changed-by-id-uses-every-entry-that-reads.md)), and the log names one left out.
An option left out is not handed, and the script decides its default.
A change to a plugin's options runs it again, handed every session, as a change to its script does.
A plugin is handed its own options only, none of the plugins it requires.

## Why

Panel types already declare options, check them by one checker and hand them as variables; a second way for plugins would be two contracts for one job, which drift apart, and a panel type and a plugin may one day be the same kind of thing.
A default lives in the script, as a panel type's does, so the declaration stays a description of what can be given rather than a second place a value is decided.

## Turned down

- A declaration of plugins' own, with kinds `on-off`, `number`, `text`, `names` and `json` and a default each, handed whole in a JSON file: a second option system beside the panel types'.
- Handing a plugin the options of the plugins it requires: nothing needs it yet.
- Drawing every option kind in Settings now: an editor the panel types do not have either; on-off options get switches in Settings › Plugins first, as PR status needs once it is a plugin's option.
