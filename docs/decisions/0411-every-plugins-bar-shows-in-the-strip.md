# Every plugin's bar shows in the strip

- **Date:** 2026-12-23
- **Area:** [The sessions held in the terminal area](../plugins.md#the-sessions-held-in-the-terminal-area)
- **Replaces in part** [0408](0408-a-plugins-bar-takes-the-terminal-areas-strip.md): a plugin's bar goes in the strip beside the others, rather than in place of the app's tab bar.

## Decision

Every plugin's bar shows in the strip above the terminal area's pane, one above the other, each with the line under it, ordered by the plugins' names; the first ends in the full-screen button, which stands alone where no plugin has a bar.
A plugin's `setBar` replaces only its own bar, and its `null`, or its going, takes only its own out.

## Why

With the tabs a plugin, the tab bar is one plugin's bar among others, and a bar that should stand in its place is had by switching the tabs off, a choice that is yours; a strip that showed one bar would have to pick which, and the shipped tabs and a plugin of your own load in no fixed order.

## Turned down

- The last bar set shows, a bar given back showing the one before it: which shows would turn on which plugin loaded last.
- A bar of a plugin you added over a shipped plugin's: a rule of precedence for what switching the tabs off already says.
