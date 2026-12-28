# A panel row holds a session to a plugin's link

- **Date:** 2026-12-07
- **Area:** [Sessions](../architecture/sessions.md#reading-sessions)
- **Partly replaced** by [0423](0423-a-panel-row-names-its-pr-as-any-link.md) on 2026-12-28: a PR is given by `link`, as a link of any kind is, and `pr` is going.

## Decision

A panel row's `session` verb may say `link`, a kind and an http or https address: a new session started from the row is held to it, kept in `meta.json` by session, gone with the session's delete.
Each plugin is handed, with the sessions it is handed, their held links of its kinds, those it declares and those it adds to, in `held`; a session whose held links changed is handed again, as one whose records changed, and the plugin prints the link among the session's links.
A PR is still given by the verb's own `pr`, which holds it as the app's PR link, not by `link`.

## Why

A row that starts a session about a ticket or a page knows what the session is about before the transcript says so, as a row about a PR does; the plugin of that kind is what can tell what the address is, so the app keeps only the kind and the address and hands them on.
Hashing the held links with a session's records reuses how a plugin is told what changed, so no second way of asking it to run is needed, and a session held to none hashes as before, so nothing runs again for it.

## Turned down

- The plugin asked to print the link itself from a row's key: the row is the panel type's, and a plugin cannot see it.
- `pr` read as a `link` of kind `pr` now: the PRs are the app's own until they are a plugin's, so a PR held this way would show nowhere.
