# claude-ui/editor

A plugin the app ships that opens a file or a link's page pressed anywhere in the window: in tabs in the drawer over the terminal area, one set per session tab, or in windows of its own.
A file of a checkout shows with its changes against the question it was opened for, a file outside every checkout with its changes since the session first changed it, and a link's page in a frame.

`plugins` in the app's `settings.json` switches it off by its name, `claude-ui/editor`.

It is the app's own opener of files and pages: while it is in force, a plugin of yours that opens them too opens them in its place only once `openers` in `settings.json` names it, a file pressed in the Explorer's Changed list included.

## What it keeps

In its data folder, beside the app's: how it draws a diff, the view, whitespace and Changes only, as you last picked them.
The base each project, or each branch of one, is measured from is the app's, set in the Explorer, and the Editor reads it.
Which files are open is kept for the run only.

## What it offers another plugin

Nothing of its own: a list of files opens one through the app's openers, with how it compares the file, and marks the file the Editor says it shows (`app.openers`).
