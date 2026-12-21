# A plugin's mark may be a button at the row's end

- **Date:** 2026-12-21
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)
- **Partly replaced** by [0384](0384-pins-are-the-plugin-claude-ui-pins.md) on 2026-12-21: a finished session's row draws no plugin's button at its end, which holds Reopen and Delete.
- **Replaces in part** [0380](0380-a-plugin-marks-a-session.md): a mark saying `at: "end"` is drawn at the row's end rather than on the line under its title.

## Decision

A mark may say `at: "end"`, and the session list's row then draws it as an icon button at the row's end, before the row's menu, in the box of the row's own buttons; without it, it sits at the end of the line under the title as before.
A tab and a panel's row draw it among their marks either way.
What a mark says of a session may name its own `icon`, drawn in place of the mark's, so one mark can show a state in two looks, such as `star-filled` and `star`, which join the app's icons for it.
Both came with the window API's 1.5.

## Why

A mark a person toggles on any session, as a star is, needs a place on every row that is pressed in one go and found in the same spot, which the row's end gives and a line of small marks does not, and it needs to say on or off at a glance, which two icons do and one icon cannot.
Pinning was that mark in the app, and moving it into a plugin must not cost its one-press star.

## Turned down

- Pinning through the menu alone, with the star only on a pinned row: pinning would take two presses and the star would move off the row's end.
- A row button as a kind of its own beside marks and actions: a mark already has a press, a tooltip and an icon, so two of each would say the same thing twice.
