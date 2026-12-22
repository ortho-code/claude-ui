# A plugin's item opens a submenu, and sits on a heading's menu

- **Date:** 2026-12-22
- **Area:** [Items on a heading](../plugins.md#items-on-a-heading)
- **Extends** [0371](0371-a-plugin-adds-actions-to-a-sessions-menu-in-named-places.md): beside a run, a plugin's item may open a submenu, and beside a session's menu, a plugin adds items to a project heading's.

## Decision

An item a plugin's action answers may give `submenu`, a list of items each with a run, in place of a run of its own (window API 1.9): a session's menu opens it as the app's own submenus open, and the bar of selecting several opens it as a menu from the action's button, each of its items unticking as the button would; a close's toast, which holds no menus, leaves such an item out.
A plugin adds items to a project heading's menu with `app.actions.registerHeading`, in one of two places, `create` after the ways to start or make something there and `own` after the heading's own items, in the order a session's menu has the plugins' items.
An item with both a run and a submenu, with neither while it is available, with a submenu that is not a list of items, or with a submenu inside its submenu is a mistake, named with the plugin as a throw is, and left out of the menu, the rest of it drawn.

## Why

Filing a session in one of several places, as Move to group ▸ and Attach to a parent ▸ do, is one item with a choice under it; a plugin taking those over needs the same shape, in a session's menu and in the bar.
A plugin that keeps groups of its own makes a new one from the project's heading, as New group… does.
A group's own heading takes the plugin's items once a plugin can declare the groups it draws.

## Turned down

- A submenu inside a submenu: the app's menus open one level, and nothing needs a second.
- A heading's items arranged by `sessionActions`: a heading's menu has few items, and none of the app's there can be moved either.
- A toast that opens a submenu: a toast holds buttons, so the item is left out there rather than drawn as a button that cannot choose.
