# A plugin's bar takes the terminal area's strip

- **Date:** 2026-12-22
- **Area:** [The sessions held in the terminal area](../plugins.md#the-sessions-held-in-the-terminal-area)
- **Extends** [0407](0407-a-plugin-reads-the-sessions-held-in-the-terminal-area.md): what a plugin reads to draw a bar, with what it does and where it stands.
- **Partly replaced** by [0411](0411-every-plugins-bar-shows-in-the-strip.md) on 2026-12-23: a plugin's bar goes in the strip beside every other plugin's, rather than in place of the app's tab bar.
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `leaveFor`, `pressLeave` and `showInList` are `app.terminalArea.tabButton` and `pressTabButton`, and `app.sessions.reveal`.

## Decision

A plugin's window code puts a bar of its own in the strip above the terminal area's pane, in place of the app's tab bar, with `app.terminalArea.setBar` (window API 1.10); the full-screen button stays at the strip's end, and the strip goes back to the app's bar when the plugin whose bar is in it gives it back or goes, another plugin's going leaving it be.
Such a bar acts through the paths the app's own tab bar acts through: a press on a tab opens its session as a press on the app's tab does (`app.sessions.open`, which opens a session not held as its menu's Open does), the tab's button leaves by the one rule the menu's leave items and the app's button follow, for the choice the plugin passes, a value of the setting `leaveButton` (`leaveFor`, `pressLeave`), its kebab lists the session's menu (`menuItems`), and its names show the session or the project in the list (`showInList`, `projects.reveal`).
It draws with the app's own tab, its drag and its fold, from the look kit.

## Why

The tabs are to become the plugin `claude-ui/tabs`, which draws the bar the app draws today; the strip is the terminal area's, so the bar sits above the pane it switches whichever plugin draws it, and needs no panel of its own in the layout.
A plugin's button follows its own choice, since `leaveButton` becomes the tabs plugin's option, and the rule behind it stays one, so a bar of a plugin's and the session's menu cannot disagree about what a leave does.
The app's tab as a component keeps the tabs plugin's bar the app's look, rather than a second tab drawn its own way.

## Turned down

- The bar as a panel type of the plugin's, placed by the layout above the terminal area: a layout could put it away from the pane it switches, and it would need a second panel placed once whatever the file says.
- A plugin drawing a tab of its own: a second look for the one tab.
