# The view shows on demand, beside the list

- **Date:** 2026-12-02
- **Area:** [Recent](../architecture/session-list.md#recent)

## Decision

A button of its own beside the view menu, always there, opens a card beside the list, as the filters open: the view on show in words, its name, id, query and layout, or each section's name, query, order, lines and the options it sets, its queries as written, where the view comes from, and the filter as typed under them.
Nothing of the view but the name the view menu says shows until it is pressed; the count under the query field still says only "Showing N of M".
One side popover is open at a time, so opening the card shuts the filters and opening the filters shuts the card.

## Why

A filter that finds nothing in a view, such as `is:finished` on Unfinished, whose query is `-is:finished`, gave no sign why: the view's own query was nowhere in sight.
The query field's room at a 320px sidebar is for filtering, so the view's query does not stand in it.
A view with sections has a query per section too, which a line or a tooltip could not hold, and a card can.

## Turned down

- The view's query as a chip inside the query field, always in sight: it takes the field's room, and a long view query such as Review's leaves little to type in.
- "Show this view" in the view menu: seen only once the menu is open.
- The view's name in the count line as a link to the card, and the view's query added to that line.
- The view menu's tooltips saying each view's query: nobody hovers to find out why a list is empty.
- The query as the field's placeholder, which goes the moment you type, when it is wanted.
