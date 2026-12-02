# A question pick leaves a checkout's own question

- **Date:** 2026-12-02
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)

## Decision

A pick of the question in the row over the list sets the checkouts that follow the panel, and leaves a checkout set on its own as it is; Follow the panel in a checkout's own menu is the one pick that puts it back, beside main forgetting the question of a checkout whose folder is gone.
The row over the list always names the panel's question, ticked in its menu, rather than Mixed while a checkout it shows is set on its own; that checkout's row says its own question.
With one checkout set on its own, the row over the list names no base and its menu counts no commits, as with more than one checkout, since a checkout set on its own follows its own question rather than the one named there.

## Why

A checkout's own question stays with the panel for every session, so the pick dropping them all reached checkouts listed only beside other sessions, out of sight when the pick was made.
A checkout on Follow the panel follows the panel, and one with a question of its own keeps it: one rule, the same from both menus.
With the question kept, Mixed hid what the panel's question was while saying nothing the rows' marks did not already say.

## Turned down

- The pick dropping every checkout's own question, as before: it changed what other sessions show, unannounced.
- A checkout's own question per session: it would undo the reason [0300](0300-the-explorer-looks-per-session.md) kept it with the panel, that it follows the checkout as a base follows its branch, and needs the most work.
- The pick dropping only the own questions of the checkouts it lists: narrower, but still a second way to undo a checkout's pick, from a menu that is not that checkout's.
