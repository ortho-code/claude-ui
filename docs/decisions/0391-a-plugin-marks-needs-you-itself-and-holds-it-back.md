# A plugin marks needs-you itself and holds it back

- **Date:** 2026-12-22
- **Area:** [Needs-you types](../plugins.md#needs-you-types)
- **Partly replaced** by [0394](0394-set-aside-is-the-plugin-claude-ui-set-aside.md) on 2026-12-22: the app keeps no set-aside mark of its own to read as a hold; set aside's hold is its plugin's `holds`.
- **Extends** [0318](0318-a-plugin-adds-needs-you-types-of-its-own-kinds.md): beside types a link marks, a plugin with window code declares types its code marks.

## Decision

A plugin with window code may declare a needs-you type without `of`, which no link marks: its code marks sessions for it with `app.needsYou.mark`, takes its reasons off with `settle`, recorded as settled by the plugin's full name, and puts them back with `restore` (window API 1.8).
The app's rules hold for it as for any reason: a finished session is never marked, a type switched off marks nothing, and a new reason takes the session's read mark off.
A plugin may also hold sessions' reasons back: its manifest's `holds` points into its part beside each session, where a moment holds back the reasons marked at or before it and `true` holds back every one.
The app's own set-aside mark is read as one such hold, so the dot, every roll-up, `is:asking`, the strength order's "what is held goes last" and a kind's first look read every hold alike, the farthest one where several hold a session.

## Why

Setting a session aside, to become a plugin, marks a reminder when its day comes and mutes what the session needed you for before; both are needs-you's, which the app still keeps, and plugins already add to it through their types.
The hold is declared, as session fields are ([0378](0378-a-plugin-declares-session-fields-over-its-data.md)), so it holds from the window's first draw rather than once the plugin's code has loaded, when every held dot would first show and then mute.

## Turned down

- A hold answered by window code, `app.needsYou.hold(rule)`: nothing is held until the code loads.
- Moving set aside after needs-you becomes a plugin, so set aside would extend that plugin's API: the larger move first, for nothing set aside gains.
- The app's needs-you reading a stand-in for the set-aside plugin's data: the app's hottest path would name a plugin it ships.
