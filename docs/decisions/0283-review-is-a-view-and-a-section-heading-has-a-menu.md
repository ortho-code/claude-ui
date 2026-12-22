# Review is a view, and a section's heading has a menu

- **Date:** 2026-11-29
- **Area:** [The review](../architecture/session-list.md#the-review)
- **Partly replaced** by [0388](0388-keep-and-the-review-view-are-gone.md) on 2026-12-22: Review is no longer a view the app ships; a section's heading keeps its menu.

## Decision

The review is the Review view, picked from the view menu as any view is: the Review button with its count, the review's own mode in the list, its Done, its hourly recount and the usage record's lines for its opening and ending are gone.
What is typed narrows Review as it narrows any view, rather than being set aside while it is open.
In the sidebar's list a view's section heading has a menu, its name and Select sessions…, which ticks every row under that heading for the bar, as a project's and a group's heading do; a `session-view` panel's heading has none, since its rows open their session whatever the sidebar is selecting.

## Why

With views a person can pick and write, a review with a button, a count and a mode of its own is one view treated unlike the rest, and every one of its extras is code that only it uses.
The one thing its mode gave that a view did not, a way to act on a whole set at once, is what any section can use, so the menu goes on every section heading rather than staying the review's.

## Turned down

- Keeping the Review button as a shortcut to the view: a second way to pick one view, which the menu already does.
- Opening a view with sections in bulk mode, as the review opened: a view is something to read first, and Select sessions… is one press where acting on a section is wanted.
- A menu on a `session-view` panel's section headings too: Select sessions… there would tick rows the panel does not let you act on.
