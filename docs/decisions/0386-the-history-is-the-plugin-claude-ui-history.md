# The history is the plugin `claude-ui/history`

- **Date:** 2026-12-21
- **Area:** [In-session history](../architecture/history.md#in-session-history)
- **Partly replaced** by [0387](0387-finishing-stays-the-apps-own.md) on 2026-12-22: finishing stays the app's, so `SessionInfo.finished` stays in the window API for good, rather than until its next major.
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `app.sessions.showTab` is `app.terminalArea.showTab`.
- **Partly replaced** by [0418](0418-the-window-apis-names-say-what-they-are.md) on 2026-12-28: `app.open.link` is `app.openers.openLink`.

## Decision

The history of a session is the plugin `claude-ui/history`, which the app ships, loaded as the window starts and switched off by its name in `plugins`.
Its window code registers the terminal area's transcript reader (`app.transcriptReader`), which the pane places in the drawer or over a cold tab's pane, with its bar beside the terminals and Ctrl+Shift+↑ and ↓; its main code reads a session's transcript, and an older copy of it, with the app's own fold through the plugin kit (`readHistory`, `readCopy`), and keeps the pins in its data folder, `pins.json`.
The mark of a session with an older copy of its transcript is the plugin's, `claude-ui/history/older-copy`, on the session's row alone, as before; a press on it shows the session's tab without starting claude (`app.sessions.showTab`) and reads the newest copy, and on a finished session it only informs, read from `SessionInfo.finished`.
A reply's link opens as a link claude prints in its terminal does (`app.open.link`).
What the app kept moves once at the first launch: the pins in `meta.json`, `historyPins` or the older `requestPins`, into `pins.json`, left in `meta.json` as they were; `superseded` in a section's `hides` renamed to `claude-ui/history/older-copy` where the app keeps it, a view file of yours naming the bare name a problem whose message lists the marks there are.
With the history switched off, the terminal area has no bar, a cold tab offers only what starts it, Ctrl+Shift+↑ and ↓ go on to claude, and a row says nothing of an older copy; its pins stay in its data folder.

## Why

The app keeps what the agent says of a session, its transcript among it, and a way of reading that transcript is one of the things a person may want to draw otherwise; the history as a plugin on the same handles as anyone's proves those handles carry a whole transcript reader, and a viewer of your own takes its place by switching it off.
The fold that turns a transcript into requests and replies stays the app's, since the session list counts an older copy's requests with it, so the history and any other viewer read the same requests.

## Turned down

- A separate transcript panel beside the app's history: a second drawing of the same conversation.
- The view keeping where it stands, shown or standing for a cold tab, itself, as the app's history did: every viewer would carry that, and the terminal area decides it once.
- The older-copy mark staying the app's, pressing through to whichever view is registered: without a history to read the copy in, it only says something nothing can be done about.
- A press on the older-copy mark of a finished session: it would open a cold tab of a finished session, which nothing else does.
  `SessionInfo.finished`, which keeps the mark only informing there, goes against the option [0384](0384-pins-are-the-plugin-claude-ui-pins.md) turned down, a field for finishing that finishing as a plugin would take away again; window API 1 keeps it until its next major, since a minor cannot drop a field.
