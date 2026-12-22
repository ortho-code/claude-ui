# A plugin acts on several sessions and stops them

- **Date:** 2026-12-22
- **Area:** [Actions on a session](../plugins.md#actions-on-a-session)
- **Partly replaced** by [0394](0394-set-aside-is-the-plugin-claude-ui-set-aside.md) on 2026-12-22: setting aside stops sessions through `app.sessions.stop` as any plugin does, the app having no set aside of its own.
- **Extends** [0371](0371-a-plugin-adds-actions-to-a-sessions-menu-in-named-places.md): an action may also act on several sessions at once.

## Decision

An action a plugin registers may give `several`, its item for several sessions at once: the bar of selecting several draws it as a button after its own, for the sessions ticked on show, and unticks them once it ran; a close's toast offers it, while it is available, for the sessions whose tabs the close removed, handing the action what puts those tabs back for an Undo of its own.
A plugin's window code may stop sessions with `app.sessions.stop`: the claude running in each session's tab is asked to leave as Stop asks it, the tab closed too where asked, under one toast whose Undo calls the plugin's and starts claude again where it stopped it, as `undoRunning` says, as setting a session aside does today, through the same code (window API 1.8).

## Why

Setting aside, to become a plugin, is offered in the bar and on a close's toast, and stops a running claude by the choice its user made, all of which the app did for it; stopping is a step in a session's life the app keeps, so the plugin asks for it rather than reaching the tabs.

## Turned down

- A plugin's buttons in the bar of their own, by a registration apart from its actions: the same act in a menu and in the bar would be two registrations to keep alike.
- The close's toast keeping its Set aside… as the app's own, calling the plugin, until the tabs are a plugin: the app would name a plugin it ships.
- A toast of the plugin's own beside the stop: the stop's Undo has to put back what the stop did to the tabs, which only the app knows.
