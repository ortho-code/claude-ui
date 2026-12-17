# The window API is version 1

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0367](0367-the-window-api-has-minor-versions.md) on 2026-12-17: an addition raises the API's minor, which a manifest names, rather than leaving its version as it was.

## Decision

The window API a plugin's window code is handed, and names in its manifest's `window.api`, is version 1, now that the Editor and the Explorer, the plugins the app ships, are written against it.
A change that would break window code written against a version comes as another version; a change that only adds to it, such as a call or a field more, does not.
This build reads version 1 alone: a manifest naming version 0 is refused, saying the version the build has.
Version 0 only ever came with builds from source, never with a release.

## Why

Version 0 made no promise, so the contract could change while the two plugins were moved onto it ([0351](0351-plugins-carry-code-in-the-window-and-on-the-apps-node.md) said so); with both running on it, it has been tried on real work, and a plugin of yours can be written against a version that holds.

## Turned down

- Reading version 0 beside version 1: no release carried version 0, so no plugin outside a build from source names it.
- Waiting with version 1 until the plugin kit is published: the kit's publishing waits for a version that holds, so it would wait on itself.
