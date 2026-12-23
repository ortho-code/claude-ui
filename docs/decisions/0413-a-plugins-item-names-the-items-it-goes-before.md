# A plugin's item names the items it goes before

- **Date:** 2026-12-23
- **Replaces in part** [0396](0396-a-plugins-actions-come-in-the-order-it-registers-them.md): a plugin's item no longer always comes after the app's own and the plugins' with names before its own; [0412](0412-the-tabs-are-the-plugin-claude-ui-tabs.md): Close tab is no longer after Finished.
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)

## Decision

An item a plugin's action answers may give `before`, a list of item names, by the names `sessionActions` gives them: it goes just before the first of them that is there, in a session's menu among the items of its place, and in the bar of selecting several among the bar's buttons on show and the plugins'.
An item with none, or none of whose names is there, comes where 0396 puts it, on the bar after the bar's own, and each is placed against the order the ones before it left, so a later one can name one already moved.
`sessionActions` in the settings still decides over it in a session's menu.
The shipped plugins use it to keep the order their items had while they were the app's: Pin in list before Mark as read, Set aside… and Clear set aside before Add note… and else Move to group, Add note… before Move to group, and Close tab between Stop session and Finished; on the bar, Set aside… before Move to group and else Stop, and Move to group before Stop.
A close's toast and a submenu keep their order.

## Why

Moving an item of the app's into a plugin moved it in the menu, to after the app's own items and among the plugins' by their names, an order nobody chose; a menu used many times a day read as changed for no reason.
A list rather than one name lets a plugin keep its place while one of the plugins it names is switched off, as set aside names the notes first and Move to group after.

## Turned down

- One name only, of the app's items: it could not put Set aside… or Add note… back, which sit among other plugins' items.
- A default `sessionActions` the app ships naming the plugins' items: the app's defaults would name its plugins, which the core does not.
- The user reshaping it with `sessionActions` alone: every user who updates would find the menu changed.
- One `before` per action rather than per item: the menu and the bar order the same act differently, Close tab before Finished in the menu and after Stop on the bar.
