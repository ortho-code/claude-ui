# Opening a session shows its project and leaves the list where it is

- **Date:** 2026-12-03
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)

## Decision

Every way to open a session opens it the same way, the way the one ask a panel has for it does (`openSession`): a press on its row in the list or on a panel's row, Open and Reopen, a toast, a sibling, a link.
It shows the session's project, unless All is on show, which stays All, and then the session's tab.
Starting a session, a fork or a worktree one included, and reading an older copy of one show its project the same way.
It does nothing to the session list itself: it never scrolls to the session's row, unfolds its group or parent, or brings the list into view; a switch to the session's project starts the list at its top with that project unfolded, as any switch of project does.
Seeing the session in the list is a press of its own, Show in list or a click on the tab on show while the keyboard is in its terminal, as [0189](0189-a-press-to-see-the-list-brings-it-into-view.md) has it for a press that asks to see the list.

## Why

A press on a panel's row opened the session where you were, so the terminal showed one project's session while the list and the tab bar stayed on another; the menu's Open on the same row went to the session's project.
Two ways to open a session answered the same question differently, and an ask that opens a tab without its project lets any panel, or a plugin's later, do the same.
Moving the list along with every opening scrolled it under the pointer, a row pressed in the middle of the list jumping up under its project's heading, and unfolded what you had folded away.

## Turned down

- A session started or an older copy read in another project dropping to All, as both did: it widens the view you chose, where the session's project is the narrowest view that shows its tab.
- The list following every opening, scrolling to the row only when it is out of view: a press still moves the list you were not looking at, and folds you closed open again.
- Keeping a second ask for the list's own row press, which opens the tab and nothing else: a panel could then still open a session without its project.
