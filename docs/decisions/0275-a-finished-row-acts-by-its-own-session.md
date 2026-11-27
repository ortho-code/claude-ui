# A finished row acts by its own session

- **Date:** 2026-11-26
- **Area:** [Selecting several](../architecture/session-list.md#selecting-several)

## Decision

What a session row offers follows whether its own session is finished, not which view the list is in: a finished session's row has Reopen and Delete in place of its pin, says when it was finished, and opens nothing on a press, wherever it shows.
The bar for selecting several offers Unfinished and Delete… where every ticked row on show is finished, or with none ticked every row on show and at least one is on show, and its ordinary acts for any other mix.
Turning the finished view on or off keeps bulk mode and its ticks, as a new search does.
The query gains `is:finished`, and `is:unfinished`, which meant "no tab, and not finished", is gone: `-is:working -is:finished` says it, and a session on its way to the trash, which `is:unfinished` also left out, is left out of the review by the review itself, as every list leaves it out.

## Why

Views are coming in which a query of your own decides which sessions a list holds, finished ones included, so a row can no longer learn from the view that it is finished; asking the session gives the same answer on every surface.
Once the bar's acts follow the ticked rows, nothing is left that made a switch of view end bulk mode, so it keeps the ticks as a search does.
`is:unfinished` beside `is:finished` read as opposites while it also left out every session with a tab; two terms that already exist say it without a word to learn.

## Turned down

- A view saying that it lists finished sessions, which switches its rows and its bar into today's finished mode: a typed `is:finished` in another view would show finished rows that act like live ones.
- A new word for "no tab, and not finished", such as `is:idle`: close to the statuses' words, and one more term to learn for what two existing ones say.
