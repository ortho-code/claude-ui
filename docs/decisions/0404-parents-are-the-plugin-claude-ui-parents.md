# Parents are the plugin `claude-ui/parents`

- **Date:** 2026-12-22
- **Area:** [Parents](../architecture/session-list.md#parents)
- **Replaces in part** [0295](0295-a-piece-of-work-hangs-from-a-parent.md): the plugin keeps who is a parent and whose child each session is, in its part beside each session, rather than the app in `meta.json`.
- **Replaces in part** [0299](0299-finishing-a-parent-finishes-its-work.md): the question before finishing a parent's children is the plugin's option `ask`, rather than the app's setting `askBeforeFinishingParent`.

## Decision

Pieces of work are the plugin `claude-ui/parents`, which the app ships, switched off by its name in `plugins`: a parent's part says `{ parent: true }` and a child's `{ of }`, its parent's id, and it declares them as the nesting `claude-ui/parents/work`, the one a view that nests draws unless the setting `nesting` names another.
Its window code loads as the window starts and adds Make parent, Remove as parent, Attach to a parent ▸ and Detach from parent to a session's menu, among the plugins' items, and New session from here after Fork; it files a fork, a `/clear`'s successor and a session started from another in the work of the one it goes on from, and lets a deleted parent's children go.
It widens a finish of a parent by its unfinished children, asking first while its option `ask` is on, keeps each child finished with its parent, and widens an unfinish of that parent by them; it draws the child's mark naming the parent, and gives `is:claude-ui/parents/parent` and `is:claude-ui/parents/child`.
Its items, its mark and its finish's widening hold only while its nesting is the one drawn.
The app keeps only what any plugin is handed: a nesting's declaration and drawing, the hub, the finish and the unfinish a plugin widens, a session's `nestedUnder` and `unstartable`, and a toast with buttons.

What the app kept of pieces of work moves once at the first launch: `meta.json`'s `parents`, `parentOf` and `finishedWith` into the plugin's parts, `meta.json` keeping them as they were, never written again, so a build from before finds them; `askBeforeFinishingParent` into the plugin's option `ask`; and the names, `is:parent`, `is:child`, the five items in `sessionActions` and a view's `nestUnderParents`, `nest` now, renamed where `settings.json` and the filter you left typed name them.
A view file still giving `nestUnderParents` says to write `nest`.

## Why

A piece of work shapes how the list nests its rows, which the nesting handle now holds for any plugin ([0402](0402-a-plugin-declares-a-nesting-the-list-draws.md)), and changes a finish, which a plugin now widens without the app keeping the relation ([0403](0403-a-plugin-widens-a-finish-and-an-unfinish.md)); no step in a session's life the app takes depends on a parent otherwise.
So pieces of work stand for their user as any plugin does: switched off, or replaced by a nesting of their own built on the same handles.

## Turned down

- Keeping parents the app's own, beside finishing, which they change: what is core about them is the finish, which stays the app's while the relation, the nesting and the items go.
- The hub as the plugin's mark: a fold is the list's, and every nesting needs one ([0402](0402-a-plugin-declares-a-nesting-the-list-draws.md)).
- The parents plugin's items offered while another nesting is drawn: they would make pieces of work nobody sees.
