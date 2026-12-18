# You can reshape a session's actions

- **Date:** 2026-12-18
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)

## Decision

`sessionActions` in the settings reshapes what a session's menu holds, by the names of its items, the app's own words, a kind's id and a plugin's full name: `places` lists the places in your order, a place of your own among them, each moving the items it names into it in that order, `*` standing for its own items no place names; `hidden` takes items out; and `rule` draws a line above a place.
Nothing is lost unless you hide it: an item no place names stays in its own place, after those named there; a place of the app's the setting leaves out comes after yours; a name that matches nothing in force, such as an action of a plugin switched off, costs only itself and is named in Settings; and nothing is hidden by default.
A place a later version of the app adds with the id of one of yours is that one place, holding the items of both; and a name stands for every item that has it, so two items of one name, such as a kind's links named as an item of the app's, move and hide together.
The setting is named for a session's actions, as the places are (`SessionActionPlace`), rather than for the menu, since once the session list is a plugin any list or tab bar in force draws them, not always as a menu.
It is set by hand, the same on every surface, its shape checked where the settings are read and its names in the window, where a plugin's code adds them.

## Why

Anything a user may want otherwise is a setting, and the order of a menu used many times a day is one: an item used often can come first, and one never used can go.
Keeping every item no place names where it was means a plugin installed later adds its actions without the setting losing them, and a mistaken name changes nothing else.

## Turned down

- Per-item overrides with positions by number: positions grow fragile once two items move, and a place of your own has no number to start from.
- Hiding and ordering within a place only: no place of your own, and no move between places.
- Named for the menu, `sessionMenu`: the session list and the tab bar are to become plugins, which may draw the same actions otherwise.
- Reshaping in Settings or by dragging in the menu, and a menu per surface: later, if the setting by hand proves too little.
