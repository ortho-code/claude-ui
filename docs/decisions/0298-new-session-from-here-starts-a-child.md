# New session from here starts a child

- **Date:** 2026-12-02
- **Area:** [Parents](../architecture/session-list.md#parents)

## Decision

New session from here, in the menu of every session not finished, after Fork, starts a session in that session's project, in its piece of work: as a child of it when it is a parent, of its parent when it is a child, and, when it is neither, after making it a parent.

## Why

Starting the next session of a piece of work, such as a plan after a research, is the moment it becomes one, so that moment should not need Make parent first.
On a child it follows the rule a `/clear` and a fork already follow: what goes on from a session joins its work, and the parent stays the parent.

## Turned down

- Offering it only on a parent and its children, which leaves Make parent as a separate first step.
- A dialog for a name or a first prompt: a new session from the "+" asks for neither.
