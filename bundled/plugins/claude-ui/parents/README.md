# claude-ui/parents

A plugin the app ships: pieces of work, a parent, the session a piece of work hangs from, and its children under it, one level deep.

It takes one option, `ask`, whether finishing a parent asks first, on until you switch it off; `plugins` in the app's `settings.json` switches the plugin off by its name, `claude-ui/parents`, and its pieces of work stay kept for when it is switched on again; while it is off, nothing is nested and a parent finishes alone.

## What it adds

- **Pieces of work**, as the app's setting `nesting` draws them, `claude-ui/parents/work` until you name another: in a view that nests, each parent first in its group, its children under it, indented, its hub counting them and folding them on a press; a child is drawn in its parent's group, in the session list and the tab bar.
- **Make parent**, **Remove as parent** (its toast's Undo puts the children back), **Attach to a parent ▸**, the unfinished parents of the session's project, and **Detach from parent**, in a session's menu; a child cannot be made a parent.
- **New session from here**, after Fork: a session started in the session's project as a child of it, or of its parent, the session made a parent first where it is neither.
- **A fork, a `/clear`'s successor and a session started from another** go in the work of the one they came from; a deleted parent's children are each their own session again.
- **Finishing a parent finishes its work**: its unfinished children with it, asking first while `ask` is on, and from the bar of selecting several whenever it would finish a child that was not ticked; unfinishing the parent brings back what went with it, however it is unfinished.
- **A child's mark** naming its parent, on its row and its tab.
- **`is:claude-ui/parents/parent`** and **`is:claude-ui/parents/child`** in a query.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since a fork or a session started from another is told to it before its tab opens, to be filed in its work.
A session's part beside it (`app.sessionData`) is `{ "parent": true }` on a parent and `{ "of" }` on a child, the parent's id, with `finishedWith`, that id again, while it was finished with its parent; so a part goes when its session is deleted.
The manifest declares the nesting `work` over them, which the list draws from the window's first draw, and the two session fields; its items are actions in the `organise` and `open` places, its mark through `app.marks`, and the finish and the unfinish it widens through `app.sessions.widenFinish` and `widenUnfinish`, so the app keeps one question, one toast and one Undo.
Its items, its mark and its finish's widening hold only while its nesting is the one drawn (`app.sessions.nestingDrawn`).
Pieces of work the app kept itself before it shipped this plugin moved into it at the first launch of that release, and the app's setting `askBeforeFinishingParent` into its option `ask`.
