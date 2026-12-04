# The Explorer lists all files, a folder at a time

- **Date:** 2026-12-04
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)

## Decision

The Explorer has a third scope, All files, which lists every file and folder of the checkouts Changed shows, the repositories nested in the first left out, since they are folders of its tree; a folder no repository holds is its own root.
Every folder starts folded and is read only once it is opened, so a tree of any size costs only what is open; `node_modules`, `vendor` and `.git` get nothing more than that.
What git ignores, asked of the repository holding each folder, everything inside a folder it ignores, and `.git` read quieter; a tracked file is never greyed, whatever a rule says.
So that greyed means ignored, a folder reads in a file's colour in every scope, its chevron telling it from a file, where the tree drew every folder muted before.
A link to a folder lists as a folder, its tooltip naming where it points; a folder lists at most 2,000 entries, its row saying how many more it holds.
It is always a tree, with a row per folder whatever `folders` says, since a chain of folders that each hold only the next is known only once each is read; the header's flat list is unavailable while it is on show, saying so, and comes back under the other scopes.
A file Changed lists wears Changed's letter for its checkout's question, which the row over the list shows under All files too, and a root set to its own says so on its row, with its kebab, as under Changed, where git read it; a repository nested in the first checkout is a folder of the tree, its files lettered for its own question with no row to say so; and a folder with one under it, folded or not, ends in a dot in the tone of a change, a deleted file included, which has no row of its own, and a repository inside the checkout only for its own changes, where it is one of the repositories read; there are no line counts and no count, and a press opens a file as This session does.
Main watches each folder listed and open while All files is on show, one watch per folder looking only at its own entries, and a change lists that folder and every open folder under it again, since a `.gitignore` there reaches them too; Refresh and a turn's end list every open folder again.
The folder holding the worktrees `claude -w` makes is a folder like any other, so a session's own worktree is listed both as a root and inside the main checkout.

## Why

A project's whole tree is too large to read at once, `node_modules` alone often holding tens of thousands of files, and only the folders opened are ever looked at.
Changed and This session list only what changed or was touched; reading a file nobody changed, or finding where one lives, needed another tool.
Git's tree watch looks every 30 seconds and never sees ignored files, such as build output, which this scope shows.
Without the marks the whole tree hides where the work is; with them, but without the question in view, a letter would not say what it is measured against.

## Turned down

- Reading one level ahead, so a folder's row could count its entries and an empty folder lose its chevron: the count would mean the entries in it where Changed's means the files under it, and the three heavy folders would need a rule of their own.
- Only the folder the panel looks in as a root: a session in a worktree also touches the main checkout, which Changed shows too.
- Honouring `folders: combined` as far as the folders are read: the rows would change shape as they are opened.
- No marks at all, as first built, and the question hidden (turned down after a look on 2026-12-04): the changes were the first thing missed.
- The line counts on the marked files too: a whole tree of rows reads quieter without them, and Changed has them.
- Folders muted in every scope, as before, with ignored folders muted too (built first, turned down after a look on 2026-12-04): every folder then looked ignored.
- A folder icon, a heavier weight, a trailing `/`, or file-type icons to tell folders from files (weighed 2026-12-04, the chevron alone tried first): each adds to the row what the chevron already says, and file-type icons need an icon set the app does not have.
- The flat list left pickable and ignored under All files (built first, turned down after a look on 2026-12-04): a switch that did nothing.
- Links shown as files and never followed: a linked folder, such as a plans folder, could not be browsed.
- No watches, listing again only on Refresh, at a turn's end and on git's tree watch: a file a build writes or a command deletes would stay as it was.
- A worktree `claude -w` made that is also a root marked inside the main checkout, and jumping to that root: that belongs with choosing the folders the Explorer shows, which is not built yet.
