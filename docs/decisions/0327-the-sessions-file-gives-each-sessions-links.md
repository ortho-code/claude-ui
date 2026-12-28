# The sessions file gives each session's links

- **Date:** 2026-12-07
- **Area:** [Types from the config folder](../architecture/panels.md#types-from-the-config-folder)
- **Partly replaced** by [0423](0423-a-panel-row-names-its-pr-as-any-link.md) on 2026-12-28: a row's `session.pr` is read until a later release only.

## Decision

The sessions file a panel's script is given holds, for each session, `links`: its links of the plugins' kinds, kind by kind, in the order the plugins tell of them, each with its kind, key, label, where it goes, the session's role on it, whether it is settled, and the facts its plugin last told of it, by field, each value as told.
While a plugin cannot tell, a link's `facts` is empty and its role and settling are what the session's own link says, as the window draws it.
A row's `session.pr` holds the new session to that PR as a link of kind `pr` too, as `session.link` would.

## Why

PRs are becoming links of a plugin's kind, like artifacts, and a panel type reading what a session links needs one shape for every kind rather than a field per kind; giving `links` now, beside `prs`, lets a type move to it before `prs` goes.
The facts are given as the plugin told them, without the tokens a query matches on, since a type filters by value, as `pr.state:` does.

## Turned down

- A field per kind, such as `artifacts` beside `prs`: core would grow a field each time a plugin adds a kind.
- Giving only what the window draws, a link's label and lines: a type could not choose rows by a PR's state, which `prs` lets it today.
