# A piece of work hangs from a parent

- **Date:** 2026-12-02
- **Area:** [Parents](../architecture/session-list.md#parents)
- **Partly replaced** by [0404](0404-parents-are-the-plugin-claude-ui-parents.md) on 2026-12-22: the parents plugin keeps who is a parent and whose child each session is, in its part beside each session, rather than the app in `meta.json`.

## Decision

Several sessions about one thing are one piece of work: one session is its parent, the session it hangs from, and the others are its children.
Make parent in a session's menu makes it one, Attach to a parent puts another session under one of its project, and Detach from parent and Remove as parent undo either.
A child cannot be a parent, so a piece of work is one level deep.
A `/clear`'s successor or a fork joins the work of the session it came from, as a child of its parent, or of it when it is the parent; the parent stays the parent.
The app keeps who is a parent and whose child each session is in `meta.json`, since Claude Code records nothing that ties one session to another.

## Why

Research, a plan, an implementation and a review are often separate sessions about the same thing, and today nothing in the app says they belong together other than a group, which is a shelf arranged by hand rather than one piece of work.
A parent serves both ways of working with it: one you go on steering from, such as an overview, and one you no longer work in, such as the research the others came from.
A successor taking over as the parent after a `/clear` would move the head of the work to whichever session was cleared last, which is not where you put it.
One level is enough for the work seen so far, and a deeper one only adds behaviour later.

## Turned down

- Lead, the earlier name: it reads as the session you steer from, which a parent you no longer work in is not.
- Head: it reads oddly in a menu.
- A `/clear`'s successor becoming the parent, with the cleared session as its child.
- Groups as pieces of work: a group is a shelf, such as Reviews, that holds unrelated sessions for as long as you keep it, while a piece of work is one thing, with a session at its head.
