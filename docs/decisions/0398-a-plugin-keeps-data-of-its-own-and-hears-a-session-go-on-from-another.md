# A plugin keeps data of its own, and hears a session go on from another

- **Date:** 2026-12-22
- **Area:** [Data per session](../plugins.md#data-per-session)
- **Extends** [0377](0377-a-plugins-data-per-session-is-kept-by-the-app.md): beside a part per session, the app keeps one part of the plugin's own.
- **Extends** [0390](0390-a-plugin-hears-a-prompt-and-a-finish-and-recommends-another.md): beside a prompt and a finish, a plugin hears a session go on from another and a delete.

## Decision

A plugin's window code keeps one part of its own that is no session's with `app.data` (window API 1.9): the app keeps it in the plugin's file beside its parts, writes it as it writes them, hands it to the window before any plugin's `activate` as the window starts, and never reads it; it stays whatever sessions go.
Through `app.sessions` it hears each session that goes on from another, `onContinued(from, to, how)`: a fork, the session a `/clear` moves a tab to, and one started from another, the fork's and the start's before the new session's tab opens; and each delete you confirmed, `onDelete(ids)`, once the sessions are in the trash, without those whose delete failed or took over 30 seconds.
It starts a session with `app.sessions.start(cwd, { from, before })`: the app mints the id, awaits `before` with it, so a part the plugin keeps for the new session is there at its first draw, tells it as going on from `from`, and opens its tab.

## Why

A plugin that files sessions in groups of its own, as the app's groups are to become, keeps a list of the groups apart from any session, since an empty group still shows, and has to file a fork, a cleared session's successor and a session started from another where the one they came from is, which the app does for its own groups today.
A plugin that ties sessions together, as parents do, has to let go of a session that is deleted, which its part's drop alone does not tell the other sessions' parts.
Each is a step in a session's life the app takes, so the plugin hears it rather than finding out later.

## Turned down

- A file in a folder apart for a plugin's own data: one more file per plugin to read, write and hand over, where the file of its parts is read, written and handed over already.
- Carrying a part over to a fork or a cleared session's successor by the app itself: what goes on with the work is the plugin's to say, as pins and notes, which are about one conversation, carry nothing.
- A start that takes a worktree: no plugin starts one yet, and a worktree's start asks its name in a dialog of the list's.
