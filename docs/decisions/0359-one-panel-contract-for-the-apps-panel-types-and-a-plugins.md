# One panel contract for the app's panel types and a plugin's

- **Date:** 2026-12-10
- **Area:** [Panels](../architecture/panels.md#one-panel-contract)
- **Partly replaced** by [0369](0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md) on 2026-12-17: the Sessions panel is to become a plugin, so its exception lasts only until it moves; the Claude panel's terminal stays the app's.
- **Partly replaced** by [0405](0405-the-session-list-stays-the-apps-own.md) on 2026-12-22: the Sessions panel stays the app's, its exception standing as this record first said.
- **Partly replaced** by [0420](0420-a-plugins-panel-has-a-host-of-its-own.md) on 2026-12-28: a plugin's panel is handed a host of its own.

## Decision

There is one panel contract, the public one the plugin kit gives: a panel type mounts a panel for each layout entry, handed the entry and the same host the app's own panels are handed, and answers the panel the layout tells when to run again, when its context moved, when it shows or hides, and when it goes.
The app's own panel types are written against it too, so a panel of the app's can do only what a plugin's can; what one needs beyond it is added to the contract for every panel, or recorded as an exception.
The Sessions and Claude panels are such exceptions, as the core of the app, which will probably not be a plugin of its own; a second agent beside claude could change that.
The other types the app ships still reach beyond it, until each is held to it.

## Why

A plugin's panel type is then as capable as the app's, and the Explorer can move into a plugin with what it does today.
Reasoned from the app's side, the contract cannot quietly fall behind: a need of the app's own panels is a need of every panel.

## Turned down

- A plugin's panel handed its element and options only, growing as plugins ask: every panel type a plugin wanted to write would wait for an addition, while the app's own panels did more.
- Giving plugins only what the Explorer needs: the next panel type would be in the same place.
