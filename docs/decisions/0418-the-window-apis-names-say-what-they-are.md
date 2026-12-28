# The window API's names say what they are

- **Date:** 2026-12-28
- **Area:** [Window code](../plugins.md#window-code)
- **Replaces in part** [0386](0386-the-history-is-the-plugin-claude-ui-history.md): `app.open.link` is `app.openers.openLink`; what it does is as that decision says.

## Decision

The openers are `app.openers`, the word the settings use, whose `openLink` opens a link and whose `setShown` says which file the opener of files shows.
A plugin's problem is told with `app.problem`, the project on show is read with `app.projects.shown`, as the session on show is with `app.sessions.shown`, and a session's project's name is its `projectName`.
The parts of a tab bar, its tab, its rows' drag, its fold and its marks for a gone project and a stop claude has not left, are in `look.tabBar`, while a session's dot and marks stay in `look`, for whatever draws a session.
The icons in `look.icons` are named without the app's constants and functions behind them, in one spelling: `chevron`, `star`, `starFilled`.

## Why

`app.open.open` read as a stutter, `app.open.showing` as a question where it is an answer, and `app.notes` as something of the notes plugin's.
`project` is a folder everywhere else in `app`, so a field of that name holding a name invites a comparison that never holds.
`PIN_ICON` drew a star, and the icons were spelled two ways, after the constants and functions of the app behind them.
No release has carried the window API yet, so its names can still change without breaking a plugin.

## Turned down

- Only moving calls and leaving these names: less to change in the shipped plugins, but a misleading name then stays until the next major.
- The old names kept beside the new ones: no plugin outside the app has a release to have used them in.
