# claude-ui/explorer

A plugin the app ships with one panel type, `claude-ui/explorer/explorer`: what changed in the checkout a panel looks in, read from git, what the session on show read or changed, or every file there.
A press on a file opens it through the app's openers, a changed file compared as the list compares it, so it opens in the Editor or in a plugin of yours that `openers` in `settings.json` names; the file the opener says it shows is marked in the list.

`plugins` in the app's `settings.json` switches it off by its name, `claude-ui/explorer`.

## Its panel's options

`cwd` is the folder the panel looks in, the session's own where left out, as a `list` panel's is; `folders` is `separate` or `combined`, how its lists of changed and of the session's files draw a chain of folders; All files draws a row per folder.

## What it keeps

Beside each session, its question, its scope, whether This session lists the files only read, and what you folded or opened; for the panel's layout entry, the last of those picks but the folds, which a session with none of its own starts from, and the question of each checkout set on its own.
The base each project, or each branch of one, is measured from is the app's, and the Explorer's base picker sets it.

## What it offers another plugin

Nothing of its own.
