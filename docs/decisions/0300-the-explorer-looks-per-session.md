# The Explorer looks per session

- **Date:** 2026-12-02
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)
- **Partly replaced** by [0305](0305-a-question-pick-leaves-a-checkouts-own-question.md) on 2026-12-02: a pick of the question in the row over the list leaves every checkout's own question as it is.

## Decision

Each session has its own look in an Explorer: the question its checkouts answer, the scope it lists, whether This session lists the files only read, and the roots and folders folded or opened by hand in each scope.
Switching to another session's tab shows that session's look, and switching back shows the first one as it was left.
A session gets a look of its own the first time it is shown, so a pick beside another session later leaves it as it is.
The looks are kept in the panel's data file, by session, so a session whose tab was closed and is opened again later comes back as it was left, also after a restart; a session's look is forgotten once the session is gone, as the panel's links to sessions are.
A session shown for the first time starts from the last question, scope and hiding picked, with every root folded or open as it starts and every folder open.
A root or folder never folded or opened by hand follows how it starts, so a worktree the session changed nothing in yet starts folded and opens once it lists a change.
A checkout's own question, picked from its row, stays with the panel for every session, since it follows the checkout rather than how the list is looked at, as a base follows its branch; a pick of the question in the row over the list, beside any session, drops every checkout's own question, as it did before.
Collapse-all opening everything opens each root by hand, so a root that starts folded stays open.
A switch back to a session read before while the panel stayed open draws its last list at once, where its scope and questions still match, and reads again behind it; otherwise the list is empty and says the read is under way, rather than showing the other session's files, which made a switch look as if it had not happened.

## Why

The same Explorer beside different sessions wants different things: beside a session in the main checkout its root open, beside one in a worktree the main checkout folded, since only the worktree's changes matter there.
One fold set for the whole panel carried whatever was last done to a root to every session, and one question did the same for the question.
Kept rather than only for the run, since a session is often closed and opened again later, and setting its look up again each time is work the app can spare.

## Turned down

- The look per root's place, the folder and whether it is the session's own checkout or the shared main checkout: it keeps folds across the sessions in one place, but it has no answer for the question or the scope, which are not about a root.
- The scope kept for the panel, with only the folds and the question per session: the scope is as much how the list is looked at beside a session as the question is.
- The looks only for the run, dropped when a tab closes, as the Editor's tabs are: a session opened again would start over.
- The same for the other panels that follow the selection, such as list panels and session views: what they show is not about one session.
