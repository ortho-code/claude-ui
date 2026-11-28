# What is ticked shows in place of the list

- **Date:** 2026-11-28
- **Area:** [Selecting several](../architecture/session-list.md#selecting-several)

## Decision

A press on the line's "N not on show" shows every session ticked at that press in place of the list, whatever the view, the filter or the project on show hides: flat, last worked on first, each row naming its project and, where it has one, its group; the review, which shows its own sets, offers no such press.
The filter is set aside meanwhile, as the review sets it aside, Grouped / Recent unavailable, and the line says "Showing what is ticked" with Back, which returns to the list with the search, the finished view and the project as they then stand, the ticks as they are.
A row unticked meanwhile stays on show until Back; Done and Esc end selecting several as everywhere.
The bar acts on everything ticked, all of it on show, by its usual rule for finished sessions.

## Why

What is ticked is easiest to check and untick as the rows you already know, with their dots, marks and menus, rather than as names in a menu.
A row leaving as you untick it would move the rows under the pointer, and a mis-press could not be ticked again.

## Turned down

- Grouped by project and group: it would depend on which projects the switcher shows, which is what hid the rows in the first place.
- Pressing the count again to go back: hard to find.
- An unticked row leaving at once.
- A menu of what is not on show, with a box per session that keeps the menu open: the first way built, replaced, since the list shows what the menu could only name.
