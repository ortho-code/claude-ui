# A panel entry's data is kept by the app, a part for the entry and one per session

- **Date:** 2026-12-10
- **Area:** [Panels](../architecture/panels.md#panels)

## Decision

What a panel type keeps for a layout entry is kept by the app, in that entry's file in `panel-data/`, and reached through the panel's host: a part for the entry as a whole, and a part beside each session, by its id.
The app keeps both without reading them, and drops a session's part once the session is gone, at the next write and at once when the session is deleted, as it drops a list panel's link to it.
Checking that what was kept is sound is the type's own, as it reads it; so is forgetting what only the type knows to be stale, such as a checkout whose folder is gone.
The Explorer's picks are kept so, their looks beside each session; picks an older build kept are read into the two parts.

## Why

The layout owns the entries, so only the app can tell when an entry's data has outlived it, and only the app knows which sessions still exist.
A part per session lets every panel type have its per-session data cleared the same way, rather than each writing that clearing again.
Kept without reading it, the data is the type's, so a plugin's panel type keeps what it likes without the app learning its shape.

## Turned down

- The data opaque as one value, the type doing its own clearing: each type keeping something per session would ask the app which sessions exist and clear them itself.
- The type keeping its data in its plugin's data folder, keyed by entry: it cannot tell when an entry goes, and it would need main code to keep a pick.
- The app reading the Explorer's picks to check and clear them, as it did: the app would know one plugin's shape.
