# What a tab bar needs stands apart in the window API

- **Date:** 2026-12-28
- **Area:** [The sessions held in the terminal area](../plugins.md#the-sessions-held-in-the-terminal-area)
- **Replaces in part** [0386](0386-the-history-is-the-plugin-claude-ui-history.md), [0400](0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md), [0401](0401-groups-are-the-plugin-claude-ui-groups.md), [0402](0402-a-plugin-declares-a-nesting-the-list-draws.md), [0407](0407-a-plugin-reads-the-sessions-held-in-the-terminal-area.md), [0408](0408-a-plugins-bar-takes-the-terminal-areas-strip.md) and [0412](0412-the-tabs-are-the-plugin-claude-ui-tabs.md): the calls they name in `app.sessions` for the terminal area and for the groups go by other names, in `app.terminalArea` and `app.structure`; what each does is as they say.

## Decision

`app.sessions` holds what any plugin may want of the sessions: reading them, hearing what happens to them, and opening, starting, stopping and finishing them.
What concerns the sessions held in the terminal area and their tabs is in `app.terminalArea`, beside the strip: `runs`, `watch`, `hold`, `onPutBack`, `showTab`, `tabButton`, `pressTabButton`, `leaveItem` and `close`.
What concerns how sessions are drawn together is in `app.structure`: `grouping`, `nesting`, `revealGroup` and `onStartedInGroup`, beside the groups.
`app.sessions.shown` reads the session on show, so that every name in `app.sessions` starting with `on` takes a listener, and `app.sessions.reveal` shows a session in the list, as `app.projects.reveal` does a project.

## Why

`app.sessions` had grown to 27 calls, 11 of which only the tabs plugin uses among the shipped ones, so somebody writing a first plugin could not see which few concern them.
No release has carried the window API yet, so its names can still change without breaking a plugin; after one, a change of name takes another major.

## Turned down

- A group `app.tabs`: easier to find, but the tabs are a plugin's ([0369](0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md)), and what the app holds is the sessions in its terminal area, whoever draws them.
- `asking` beside the tab bar's calls, whose fold is its only user among the shipped plugins: it answers for any sessions, such as those of a list of a plugin's own.
