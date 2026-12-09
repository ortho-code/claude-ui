# The command type's script is deprecated

- **Date:** 2026-12-09
- **Area:** [The `command` type](../architecture/panels.md#the-command-type)

## Decision

The `command` type's `script` option is deprecated, and with it the config folder's `scripts/`, the place the docs named for one: it still runs, with a note on each panel giving it, saying what to give instead; a later release removes both.
A script of the config folder moves into a plugin as a panel type of kind `command` ([0340](0340-a-panel-type-can-be-of-kind-command.md)); one under `~/` or at an absolute path becomes a command line, `"command": "~/bin/status.sh"`, which the login shell runs in the panel's folder as `script` did.
Nothing moves on its own, as for `panel-types/` ([0336](0336-panel-types-is-deprecated.md)).

## Why

A `command` panel then has one field, its command line, which is configuration; a script that extends the app lives in a plugin, shared by copying its folder and switched off with it.
A path under `~/` is a home path, so the command line keeps what `script` guaranteed: no project's file can take the place of yours.

## Turned down

- Only a `script` inside the config folder deprecated, `~/` paths kept: two ways left to run a file of yours from a `command` panel.
- `script` kept for good: a second home for what a plugin carries.
