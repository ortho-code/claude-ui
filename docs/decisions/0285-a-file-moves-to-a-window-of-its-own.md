# A file moves to a window of its own

- **Date:** 2026-11-26
- **Area:** [The `editor` type](../architecture/panels.md#the-editor-type)
- **Partly replaced** by [0315](0315-an-editor-window-holds-tabs.md) on 2026-12-06: a window holds files of any session in tabs and closes once its last tab goes, a file it holds is shown there wherever it is opened, and a file opened while the main window's Editor is out of sight goes to the window last focused; Back to the main window leaves the window open with its other tabs.

## Decision

Move to new window in an Editor tab's menu takes the file out of the Editor and shows it in a second window with nothing else in it: the file's tab, the diff with its header and stepper, and Back to the main window.
One window per file: moving a file that a window shows already brings that window forward.
The window follows no session tab, and steps on through the files of the list it was opened from, taking the name of the file it shows.
How it draws the diff (the view, hidden whitespace, Changes only) starts as the Editor's picks were and is its own from then on, kept for as long as the window is open and never for the main window.
Back to the main window puts the file it shows back as a kept tab of the session tab on show, opening the drawer when the Editor is not docked, and closes the window; closing it otherwise drops the file, as closing a tab does.
It opens at a fixed size with no position of its own, and nothing of it is kept across a restart.
It closes with the main window.

## Why

The split shows two files at once, but nothing could leave the one window, which is what a second screen needs, and a file read beside several sessions vanished from the Editor at every switch of session tab, since the Editor's files are per session tab.
A window of its own answers both, and keeps the Editor's own rule of one set of files per session tab untouched: the file leaves the set, as a move to the other side takes it from one side.
Its picks are its own because two windows writing the one kept pick would each undo the other.
Back goes to the session tab on show because the one the file came from may be closed by then.
A position of its own would need remembering where you put it, and with it the frame-offset correction the main window gets; that, and keeping the windows across a restart, waits for the Editor's tabs to be kept at all.
It closes with the main one because a window left open would keep the app from quitting, which it does outside macOS once no window is left.

## Turned down

- A whole second Editor, with its own tabs and split: a set of files for the whole window beside the per-session ones, a second concept for one need.
- Keep for every tab, a file shown in the main window's Editor whatever session tab is on show: it does not reach a second screen, and can come later if that need comes up without one.
- A file as a panel in the layout: the layout is your file, which the app never writes.
- Several windows of one file.
- The picks shared live with the main window's Editor.
- Back into the session tab the file came from.
- The file left in the Editor as well.
