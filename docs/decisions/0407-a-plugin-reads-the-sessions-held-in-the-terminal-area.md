# A plugin reads the sessions held in the terminal area

- **Date:** 2026-12-22
- **Area:** [The sessions held in the terminal area](../plugins.md#the-sessions-held-in-the-terminal-area)
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: the sessions held are read through `app.terminalArea.runs`.
- **Partly replaced** by [0419](0419-a-plugin-reads-every-session-and-acts-on-one-as-the-app-does.md) on 2026-12-28: a plugin's window code reads every session as data.

## Decision

A plugin's window code reads what a tab bar draws a session's tab with (window API 1.10): the sessions held in the terminal area, running or cold, in their order (`app.sessions.runs`); a session's status, whether its dot shows it read, its project's name, its siblings and its worktree (`app.sessions.byId`); the projects, their order, names, the one on show and a gone folder's reason (`app.projects`); the groups drawn and which a session is drawn in (`app.structure`); and the strongest of several sessions that asks for you, as the tab bar's fold reads them (`app.sessions.asking`).
It draws a session's dot and the marks its tab carries with the app's own components, `look.sessionDot` and `look.sessionMarks`, which the app's tab bar draws with too, so one rule paints every dot and one draws every tab's marks, the plugins' among them, whoever draws the bar.

## Why

The tabs are to become a plugin, `claude-ui/tabs`, which draws its bar from what any plugin is handed; each handle is shaped by what the app's own tab bar draws with today, its first user.
A mark call per kind of mark would leave a bar of a plugin's without the marks added after it; one call for all of them draws whatever is registered.

## Turned down

- A handle per mark (the siblings, the worktree, the clock, the hub): a bar written against them misses every later mark.
- A plugin drawing its own dot from a session's status: a second rule for the one dot, which needs-you, the read mark and the stop all paint ([0397](0397-needs-you-and-the-dot-stay-the-apps-own.md)).
- Every session as data, for a list of a plugin's: the session list stays the app's ([0405](0405-the-session-list-stays-the-apps-own.md)), and no list of a plugin's is planned.
