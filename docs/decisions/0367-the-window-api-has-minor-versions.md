# The window API has minor versions

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0362](0362-the-window-api-is-version-1.md): an addition to the window API raises its minor rather than leaving its version as it was, and a manifest names the minor it needs.
- **Partly replaced** by [0425](0425-the-window-api-starts-at-1-0.md) on 2026-12-28: this build has 1.0, and what a minor added is marked where it is described rather than listed in a table.

## Decision

A plugin's manifest names the window API it is written against in `window.api` as a whole number, its minor 0, or as text such as `"1.1"`: this build reads major 1 with a minor up to its own, and refuses a later minor, saying it needs a later version of the app, as it refuses another major.
Each addition to the API raises the minor (`WINDOW_API_MINOR`), and the plugins' contract lists what each minor added, which a test holds to the minor the build has; the window code is handed the minor beside the major, as `app.minor`.
This build has 1.1: 1.0 with `app.minor`, `app.main.onRestart` and the components `look` gained when it became the only way to them.

## Why

With additions leaving the version as it was, a plugin using a call a later build added loaded on an older build and failed at the call, with nothing saying why; naming the minor it needs, it is refused as it loads, and from this build on the refusal says it needs a later version of the app.
`app.version` stays the major, as version 1 handed it, so code written against 1.0 reads what it read; the minor is a field more, as an addition is.
Text keeps the version as written: `1.10` as a number would read as `1.1`.

## Turned down

- A field of its own for the app version a plugin needs, such as `minApp`: it ties a plugin to the app's releases rather than to the API it uses, and a build from source has no release to compare.
- `app.version` turned into `"1.1"`: code written against 1.0 comparing it with `1` would break.
