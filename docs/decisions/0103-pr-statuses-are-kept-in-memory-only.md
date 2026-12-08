# PR statuses are kept in main's memory only

- **Date:** 2026-10-22
- **Area:** [Reading sessions](../architecture/sessions.md#reading-sessions)
- **Replaced** by [0328](0328-prs-are-plugins-the-app-ships.md) on 2026-12-08: the github plugin keeps what GitHub last said of each PR in its data folder, so a launch asks again only what could still change.

## Decision

The PR statuses are kept in main's memory only, so a launch asks again.

## Turned down

- A file across restarts: a file and a writer more for under a second saved.
