# A parent's children nest under it

- **Date:** 2026-12-02
- **Area:** [Parents](../architecture/session-list.md#parents)
- **Partly replaced** by [0402](0402-a-plugin-declares-a-nesting-the-list-draws.md) on 2026-12-22: a view nests with `nest`, by the nesting the setting `nesting` names, and `nestUnderParents` is read as `nest`.

## Decision

In a view by project that asks for it with `nestUnderParents`, as Everything does, every parent in a group, and among the sessions in no group, comes first, ahead of the pins, its children right under it and indented, and then the other sessions in the view's order.
The parent's hub counts its children and folds them on a press, kept across launches as a group's fold is.
A flat view, such as Recent, nests nothing, and a child whose parent is not drawn, as when a search leaves it out, is a plain row where it sorts.

## Why

Without nesting a child is only a row in its parent's group, so a piece of work cannot be seen as one.
The hub already says a session is a parent, so making it the fold control adds no new control to a row, and the count it shows says what folding would hide.
A flat view orders by something else, such as activity, which nesting would break; there the hub still marks the parent.
Nesting under a parent that is not drawn would leave an indented row under nothing.

## Turned down

- A chevron of its own before the parent's title: a control only parents have, which pushes their title out of line with every other row.
- Nesting in every view: it overrides the order a flat view is for.
