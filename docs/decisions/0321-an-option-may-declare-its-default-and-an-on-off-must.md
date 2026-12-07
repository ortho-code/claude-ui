# An option may declare its default, and an on-off must

- **Date:** 2026-12-07
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

An option a panel type or a plugin declares may say `default`, a value of its kind, checked as a value given is; an option not given is handed to the script at its default, and where Settings draws the option, it shows it.
An `on-off` must say one; every other kind may, and a list's field has none, since an item hands the list as written.
An option may also say `words`, what Settings calls it beside its control.
Settings › Plugins lists each plugin in force that declares an `on-off` option, by its title, with a switch for each, showing what the settings give, else the default; a switch put back at its default takes the option out of `settings.json`.
While `plugins` has a mistake in its shape the switches cannot be changed, since a save would then write the setting whole over every entry of it; a Reset of `plugins` puts the switches back at their defaults too.

## Why

A switch always shows on or off, so Settings has to know which an option not given is; with the default only in the script, it could not, and a switch showing off for an option the script reads as on would mislead.
Declared once, in the manifest, the default is both what Settings shows and what the script is handed, so the two cannot disagree.
For a `text`, a `list` or a `number`, not given is a state of its own ("none") that Settings can show honestly where it draws one, so a default stays a convenience there.

## Turned down

- The default left to the script, as decided the day before: Settings could not draw a switch.
- An on-off drawn as three choices, the plugin's default, on and off: honest without a declared default, but PR status, which is to become such an option, would stop being a switch.
- A switch that reads off while the option is not given: wrong for every option whose script reads not given as on.
