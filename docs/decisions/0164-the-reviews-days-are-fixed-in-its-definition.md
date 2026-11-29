# The review's days are fixed in its definition

- **Date:** 2026-11-04
- **Area:** [The review](../architecture/session-list.md#the-review)
- **Replaced** by [0277](0277-views-ship-as-files-and-are-changed-by-id.md) on 2026-11-28: the review is a view the app ships as a file, and `views` in settings.json changes its days.

## Decision

The review's two numbers of days are written in its definition (`REVIEW`) and nowhere else, and are fixed until views can be overridden.

## Turned down

- A setting: it would be a second place for what the view's query says.
