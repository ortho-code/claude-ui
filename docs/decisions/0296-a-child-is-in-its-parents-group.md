# A child is in its parent's group

- **Date:** 2026-12-02
- **Area:** [Parents](../architecture/session-list.md#parents)
- **Partly replaced** by [0400](0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md) on 2026-12-22: a child is drawn in its parent's group whichever grouping is drawn, rather than only kept there in the data of your own groups.
- **Partly replaced** by [0401](0401-groups-are-the-plugin-claude-ui-groups.md) on 2026-12-22: a child moved alone to another group is no longer detached; its Move to group is unavailable, and Detach from parent puts it back in the group its own data names.

## Decision

A child is always in its parent's group, or in none with it.
Attaching a session to a parent moves it into the parent's group, moving the parent moves its children with it, and moving a child to another group on its own detaches it, the toast saying so with an Undo.
The parents and their children are part of the group state, read and written whole with the groups.

## Why

A child that could sit in any group would need a mark on its row naming a parent shown elsewhere, and rules for where it nests, before anyone has used pieces of work; kept in one group, a piece of work stays in one place in the list.
Holding the two in one state means one write for a move, one copy in the window and one answer from main, so the groups and the parents can never disagree.
Letting children sit elsewhere later only adds behaviour, so nothing set up now breaks then.

## Turned down

- Children in any group, with a mark naming their parent.
- The parents in a state of their own beside the group state, which every move would have to write and answer beside it.
