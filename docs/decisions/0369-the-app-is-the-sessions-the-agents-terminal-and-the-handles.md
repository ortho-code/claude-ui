# The app is the sessions, the agent's terminal and the handles

- **Date:** 2026-12-17
- **Area:** [Principles](../principles.md#the-app-is-the-sessions-the-agents-terminal-and-the-handles)
- **Partly replaced** by [0387](0387-finishing-stays-the-apps-own.md) on 2026-12-22: finishing is the app's own, part of the sessions, rather than a way of acting on sessions that moves to a plugin.
- **Partly replaced** by [0397](0397-needs-you-and-the-dot-stay-the-apps-own.md) on 2026-12-22: the dot, needs-you and the roll-ups are the app's own, part of the sessions, rather than plugins.
- **Partly replaced** by [0405](0405-the-session-list-stays-the-apps-own.md) on 2026-12-22: the session list, its views, the switcher and the projects are the app's own, rather than a plugin, and the Sessions panel's exception to the panel contract stands.
- **Replaces in part** [0359](0359-one-panel-contract-for-the-apps-panel-types-and-a-plugins.md): the Sessions panel is to become a plugin, so its exception to the panel contract lasts only until it moves; the Claude panel's terminal stays the app's.

## Decision

The app's own part is three things: the sessions an agent keeps, the agent's real CLI in a terminal for a session, and the handles everything else is built on, the plugin API and its loading, the layout and its panels, the config folder and the settings, the openers, the query and the fields it reads, and the window's boundary.
Everything else is a plugin, the app shipping the ones most users want: every way of drawing, organising, marking and acting on sessions, the session list and the tabs among them, each moving out of the app once a plugin can do what it does.
What the agent says of a session, its transcript and its status from its hooks, is the app's data; the dot, needs-you and the roll-ups that draw it are plugins.
The principles speak of an agent rather than of Claude Code, which is the only agent today, and the code stays Claude Code's until a second one is real.
Retire work; do not add it leaves the principles: it is a rule for designing the plugins the app ships, and each one that exists for it says so in its own docs.

## Why

With the session list a plugin, anyone can build something entirely different in its place, and the other plugins reach it through the app's handles, so a list of your own costs them nothing.
Written for an agent, the principles hold when a second agent, such as Codex, runs beside Claude Code.
A rule about which marks are worth adding judges features, which are the plugins' now, not the app.

## Turned down

- The history a plugin, and groups and the session list the app's: the line would still run through ways of organising sessions, and a list of your own could not take groups' place.
- The principle kept as it was, with the session list, its groups, the tabs, the history and the status cues as the app's core.
