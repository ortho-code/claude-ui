# The tabs are the plugin `claude-ui/tabs`

- **Date:** 2026-12-23
- **Partly replaced** by [0413](0413-a-plugins-item-names-the-items-it-goes-before.md) on 2026-12-23: Close tab sits between Stop session and Finished.
- **Area:** [Tab lifecycle](../architecture/claude.md#tab-lifecycle-a-tab-can-exist-without-a-process)
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `app.sessions.holdRuns` and `runs` are `app.terminalArea.hold` and `runs`.

## Decision

The tabs are a plugin the app ships, `claude-ui/tabs`: the tab bar, its order, its fold, the tab each project returns to, putting the open tabs back at launch, and Close tab in a session's menu.
The app keeps the sessions held in the terminal area, their claude, the pane that shows them and the session on show; the plugin holds its open sessions there (`app.sessions.holdRuns`), follows the ones the app holds (`app.sessions.runs`), keeps its own data, and answers the project switch (`app.terminalArea.returnTo`).
Close tab is the plugin's item, after Finished, acting through the app's `close` leave, so its toast with Undo and Finished is the app's; an Undo that puts sessions back is heard (`app.sessions.onPutBack`), and the tabs put each where it stood.
The setting `leaveButton` is the plugin's option `button`, and what the app kept of the tabs, the open tabs, where each project returns to and the fold, moved into the plugin's data at the first launch.

## Why

Someone working one session at a time from the list, with no bar and nothing put back at launch, would switch the tabs off, and a bar of another plugin's can take their place; what is said of a session's run stays the app's whatever shows it ([0406](0406-what-is-said-of-a-sessions-run-stays-the-apps.md)).

## Turned down

- Close tab with a toast of the plugin's own: the close's toast offers Finished and the plugins' items for several sessions, a second copy of the app's close.
- The tabs keeping their order by session id: claude's own `/resume` moves a run to another session with nothing to say so, and the tab would leave its place; they keep it by the run (`SessionRunInfo.run`).
