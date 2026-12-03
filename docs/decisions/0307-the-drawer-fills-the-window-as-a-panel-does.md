# The drawer fills the window, as a panel does

- **Date:** 2026-12-03
- **Area:** [Full screen](../architecture/panels.md#full-screen)

## Decision

A Full screen button in the head of whatever the drawer shows, the Editor's and the history's, puts the drawer over the whole window, and the same button, Back to the drawer, puts it back as it stood: beside claude, or over the whole pane on a tab with no claude.
It is a panel's full screen: the terminal area fills the window, the drawer covers all of it, its tab bar and the history's bar included, and every other panel is told it is hidden.
What ends a panel's full screen ends it too: the button, the drawer closing (Esc, a press on the lit icon of its rail, the last file closing, a switch of tabs), which is the drawer's way of having nothing left to show, and another panel brought into view, such as the docked Editor for a file opened from the history.
Switching between the history and the Editor on the drawer's rail keeps it, as switching tabs keeps a full-screen terminal area.
Nothing of it is kept: the next opening of the drawer stands as it did before the press, and a launch never starts with it.
The button is there whenever the drawer is open, over a tab with no claude too, where the drawer already covers the pane but not the window; a docked Editor has the Editor panel's own button instead, and a docked history has none.
A terminal area that already filled the window when the button was pressed still fills it after Back to the drawer.

## Why

A file or a long reply read in the drawer often wants more room than two-thirds of the terminal area, and docking it to then put the Editor panel full screen is two moves and changes the window's Dock.
The drawer is not a panel, so it rides on the terminal area's full screen rather than a second mechanism beside the tree's: what leaves full screen, what is told it is hidden and what is never kept then hold for it without being written again.

## Turned down

- The drawer over the terminal area only, the tab bar and the rest of the layout left in view: cheaper, since a cold tab's drawer already stands that way, but it is not what Full screen means anywhere else in the app.
- Full screen kept across the drawer closing, so the next file opens over the whole window again: a panel's full screen ends when the panel has nothing left to show, and the drawer would have answered the same question differently.
- Hiding the tab bar and the history's bar while the drawer fills the window, rather than covering them: the terminal under it would then change height on the way in and out, on top of what the terminal area's own full screen already changes.
