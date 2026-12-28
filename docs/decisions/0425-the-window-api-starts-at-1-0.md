# The window API starts at 1.0

- **Date:** 2026-12-28
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0367](0367-the-window-api-has-minor-versions.md): this build has 1.0, and what a minor added is marked where it is described rather than listed in a table.

## Decision

The first window API a release carries is 1.0, whatever minors it went through before.
From then on each addition raises the minor, and the plugins' contract marks what a later minor added with that minor, where it describes it.
A test holds the names in the contract's tables of the window API to its types.

## Why

Nobody outside a build from source has written against the minors before the first release that carries the API, so their history would tell a reader nothing they can use, and many names of those minors were changed or moved since.
A mark where a thing is described is read when it matters; a table of minors beside it is a second place to keep right.

## Turned down

- Keeping 1.11: the marks and the table would describe builds nobody has.
- Reading a minor above 0 as 1.0 for plugins written against those builds: many names they may use are gone, so one using them would load and then fail.
