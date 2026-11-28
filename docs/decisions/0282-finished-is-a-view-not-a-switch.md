# Finished is a view, not a switch

- **Date:** 2026-11-28
- **Area:** [Reopening the way you left it](../architecture/window.md#reopening-the-way-you-left-it)

## Decision

The finished sessions are the Finished view, `is:finished` by project and group, picked from the view menu as any other view; the Finished pill among the filters, which swapped the list's set for the finished sessions, is gone, and the sidebar's kept state no longer holds it.
A list left with the switch on opens on the view it had picked.
The filter's count compares what is typed with what the view holds, so in Finished it counts finished sessions, without a word of its own to say so.
A project whose sessions are all finished is drawn with its rows in a view that holds them, and as its empty heading only in a view that does not.

## Why

Once views exist, a switch that replaces any view's query with `is:finished` is a second way of picking a view, and one that does not show in the menu that names the view on show.
With Finished a view, what the list shows is said in one place, and a view of yours can hold finished sessions too, such as `is:finished active:>=today-7d`.

## Turned down

- Keeping the pill as an `is:finished` term in the field: every view as the app ships it but Finished holds `-is:finished`, so in those the term would empty the list.
- Moving a kept switch that was on into a pick of Finished: the switch was a moment's look rather than a place to come back to, and the menu is one press away.
