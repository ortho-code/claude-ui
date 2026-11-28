# Every act unticks what it acted on, and the count says what is ticked out of sight

- **Date:** 2026-11-27
- **Area:** [Selecting several](../architecture/session-list.md#selecting-several)
- **Partly replaced** by [0280](0280-what-is-ticked-shows-in-place-of-the-list.md) on 2026-11-28: a press on the button shows what is ticked in place of the list, rather than listing it in a menu.

## Decision

The line of selecting several counts every session ticked, and where some of them are not on show, whether a search, the finished view or the project picked hides them, a button beside the count says how many; a press lists them, each unticked by a press of its own, or all at once.
The bar still acts only on the ticked rows on show.
Every act of the bar unticks the ticked rows it was pressed for once it goes ahead, whether their rows leave the list or stay, and whether or not it had something to do for each; an act whose question or dialog is called off unticks nothing, and an Undo puts back what the act did, not the ticks.

## Why

With the finished view keeping the ticks, a count of the rows on show alone read "0 ticked" while sessions were still ticked out of sight, and nothing showed which.
Counting them without unticking after an act would have filled the line after every Finished, Delete or Keep with sessions that had left the list because they were dealt with, so each act clears what it used, one rule for every act.

## Turned down

- The bar acting on every ticked session, on show or not: one press could finish or stop sessions out of sight, and a mix of finished and unfinished sessions has no one set of acts.
- Unticking only the sessions an act takes out of the list: a rule that decides act by act, where one rule for every act is easier to predict.
- Leaving the ticks after an act: the count of what is out of sight would grow with every act.
- A query term for what is ticked, alone: it sees only within the list as it is filtered, so a ticked finished session would stay out of sight while the finished view is off.
