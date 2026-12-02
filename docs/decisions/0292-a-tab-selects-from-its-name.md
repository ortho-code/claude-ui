# A tab selects from its name

- **Date:** 2026-12-02
- **Area:** [UI conventions](../architecture/ui-conventions.md#ui-conventions)

## Decision

A tab, in the tab bar and in a panel's tabs such as the Editor's, selects only from its name, which underlines while the pointer is on it, as a row's title does ([0291](0291-a-row-acts-from-one-part.md)).
What leads the name does not select: a claude tab's dot toggles the session's read mark while it has something to mark and otherwise selects nothing, and its marks only inform.
No part of the tab outside its name, its dot, its kebab and its button selects it, the space after the button included, and on a panel's tab a double-click renames or keeps it only from its name.
A middle-click anywhere on the tab still presses its button, a right-click anywhere still opens its menu, and a drag still starts anywhere on it but its kebab and its button.

## Why

A press on the room after a tab's kebab and button selected the tab, so the tab gave no way to tell where a press would select and where it would act on the button, the same question 0291 answered for a row.
A dot that selected the tab while it had nothing to mark, and marked the session read while it had, did two different things by a state the pointer cannot see, so it does neither when there is nothing to mark, on every tab.
A middle-click and a right-click cannot be taken for a selection, so they keep the whole tab, as a drag does, which is how a tab is moved.

## Turned down

- Leaving tabs as they were and changing rows only: a tab and a row would then answer the same question differently.
- The dot and the marks selecting along with the name: the dot then selected or marked read by a state the pointer cannot see.
