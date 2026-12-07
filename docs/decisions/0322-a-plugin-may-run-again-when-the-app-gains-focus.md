# A plugin may run again when the app gains focus

- **Date:** 2026-12-07
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

A plugin's `links` may say `focus`, a duration from a minute to a day: when an app window gains focus, main runs each plugin whose `focus` has passed since its last good run this launch, or that has had none yet, as a run that hands it everything.
A plugin whose run is under way or waiting is left to it, and one without `focus` is not run on focus at all.

## Why

A plugin that asks an outside service what it knows of its links, as one asking GitHub about PRs will, goes stale while you are away; coming back to the app is when that matters, and the app already asks GitHub again then.
Main sees every window's focus itself, so no window has to tell it, and the bound since the last good run keeps switching between windows from running a plugin each time.

## Turned down

- Only a shorter `interval`: it would ask the outside service all day, also while nobody looks.
- The window telling main it gained focus: main hears it from Electron directly, for every window the app has.
