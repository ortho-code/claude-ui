# A plugin reads every session and acts on one as the app does

- **Date:** 2026-12-28
- **Area:** [The sessions](../plugins.md#the-sessions)
- **Replaces in part** [0407](0407-a-plugin-reads-the-sessions-held-in-the-terminal-area.md): a plugin's window code reads every session as data, which that decision turned down.

## Decision

A plugin's window code reads every session the app has (`app.sessions.all`), why one needs you (`needsYou`) and its links (`links`), each reason and each link in the shape a panel's sessions file gives it.
It opens a session with a first prompt, starts one with a name, a first prompt and a group, starts one in a worktree, forks and finishes one, lists its menu for a panel's row, and selects a project (`app.projects.select`), each through the app's own path, with its dialog, its question, its toast and its Undo.
A start, like a fork, brings the terminal area into view, where the new session's tab is, as every new session in the app does.
The session list stays the app's own ([0405](0405-the-session-list-stays-the-apps-own.md)).

## Why

A board, a dashboard or a review queue is a view of its own beside the list, not a list in its place, and none could be built from sessions read one at a time by an id already known.
Window code had no call of its own to fork or finish a session, to start one in a worktree, to give a start a name, a prompt or a group, or to select a project: only a panel's host had, so a plugin's action, mark or bar did without.

## Turned down

- Leaving them on the panel's host alone: a plugin without a panel could never take them.
- Reading only the sessions that are not finished, as the sessions file has them: a search or an overview wants the finished ones too, and `finished` tells them apart.
- Sending a prompt to a session that runs: typing into a live session is never the app's to do.
