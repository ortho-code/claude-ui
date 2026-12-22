# Finishing stays the app's own

- **Date:** 2026-12-22
- **Area:** [Principles](../principles.md#the-app-is-the-sessions-the-agents-terminal-and-the-handles)
- **Replaces in part** [0369](0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md): finishing is not among the ways of acting on sessions that move out of the app; it is part of the sessions, as starting, stopping and deleting are.
- **Replaces in part** [0386](0386-the-history-is-the-plugin-claude-ui-history.md): `SessionInfo.finished` stays in the window API for good, rather than until its next major.

## Decision

Finishing a session, and making it unfinished, is the app's own, beside starting, resuming, stopping and deleting it: a finish asks claude to leave, closes the session's tabs at its exit, and puts the session away, which the session list, the switcher, the tab bar, a session's menu, the bar of selecting several and needs-you each act on.
`is:finished` stays a word of the app's, and `SessionInfo.finished` tells a plugin whether a session is finished.
What a plugin adds hears a finish from the app.

## Why

Every surface that treats a finished session differently asks the app whether it is finished, and the finish itself needs the tabs and claude's exit, which only the app has.
A plugin would have kept only the act's words and when each session was finished, behind a handle that every one of those surfaces read: finishing under another name.

## Turned down

- Finishing as a plugin the app ships, over a handle "put away" that a plugin provides and the app's surfaces read: the handle is finishing itself, and it needed a rule for deleting a session while no plugin provides it, a single place for the provider, and a finish's one write split into three.
- The app reading a shipped finishing plugin's data through a stand-in until the session list and the tabs become plugins: the app's widest dependence on a plugin it ships.
- Finishing moved only after the session list and the tabs: the plugins that hear a finish would move first against a finish the app still owns, which is where it is anyway.
