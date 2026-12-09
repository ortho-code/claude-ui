# A view's section says it is counted

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

A section of a view may say `"counts": true`, one section of a view at most: a `session-view` panel showing the view counts that section's rows on its icon and beside its title, whether the panel is on show or the section folded; a view with no such section has no count.
Now's Needs you says it, so Now counts as before, and the app's code names no view to count.

## Why

The panel counted Now's Needs you by Now's id and the section's, written in the app's code, which would stop working once Now is a view a plugin ships, and could never count a view of yours.
A field on the section puts the choice with whoever writes the view, as every other part of a view is.

## Turned down

- Counting the first section, or every row: Now's count would change meaning, from what asks for you to everything it holds.
- Keeping the rule in the app's code under Now's full id: the app's code would name a view of a plugin it ships for something other than moving old data.
