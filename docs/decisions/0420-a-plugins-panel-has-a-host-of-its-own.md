# A plugin's panel has a host of its own

- **Date:** 2026-12-28
- **Area:** [One panel contract](../architecture/panels.md#one-panel-contract)
- **Replaces in part** [0359](0359-one-panel-contract-for-the-apps-panel-types-and-a-plugins.md): a plugin's panel is handed a host of its own, a part of the one the app's own panels are handed; how a panel is mounted, and what the layout tells it, stay one contract for both.
- **Replaces in part** [0381](0381-notes-are-the-plugin-claude-ui-notes.md): the panel host has no `editNote`, and a session it names no `note`.

## Decision

A panel a plugin's window code draws is handed what concerns the panel itself: where it looks, what the app keeps for its entry, its header with its views, tabs, count, status and problems, its place in the window, and the sessions its items started.
Everything else a plugin does goes through `app`, with a panel or without one: the sessions, the projects, the drawer, the terminal area and the clipboard.
The app hands over those names alone at run time too, so a plugin in plain JavaScript cannot come to lean on another.
A plugin reaches a session's note through what the notes plugin's `activate` answers, by `app.recommended` or `app.required` as its manifest names that plugin, as it reaches any other.

## Why

The host carried every ask the app's own panels make, 27 names beyond the panel's own, and the window API's first release would have promised to keep them all.
Most were in `app` already, so the same act had two names, and most of those that were not are there now ([0419](0419-a-plugin-reads-every-session-and-acts-on-one-as-the-app-does.md)), so a plugin's panel can still do nearly all it could.
What is left out can be added later without breaking a plugin; what is handed out by accident can only be taken away in a next major.

## Turned down

- The app's own host for a plugin's panel, as 0359 has it, so neither falls behind: what the app's panels need changes with the app, while a plugin's host is kept.
- Leaving names out of the types only: a plugin in plain JavaScript would find them and use them.
