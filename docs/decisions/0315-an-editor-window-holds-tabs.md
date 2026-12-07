# An Editor window holds tabs

- **Date:** 2026-12-06
- **Area:** [The `editor` type](../architecture/panels.md#the-editor-type)

## Decision

A window a file is moved to is an Editor of its own: it holds files in tabs, of any session, follows no session tab, and closes once its last tab goes.
A tab of a file outside git or of an artifact, whose diff or page is a session's, names that session in its tooltip.
A tab's menu moves its file to a new window, to the window showing another file, or, in a window, back to the main window, and each move takes the tab out of where it was.
Dragging a tab out of its window, frame included, and letting go of it over another Editor window moves it there, and over the main window, from an Editor window, puts it back; let go of anywhere else, it stays where it was.
Main finds the window by the point the drag was let go at, against each window's bounds; Electron tells nothing of which window lies on top, so where windows overlap an Editor window wins over the main window, the one raised last first, and a window lying over the one the drag started in is not reached, since the release then falls inside the window it started in.
A file opened that a window holds already is shown in that window, with the newer comparison it was opened with, so no two Editor windows hold the same file.
While the main window's Editor is out of sight, not docked and its drawer closed, a file opened, from the Explorer, the history, a link in the terminal or a session's artifacts, goes to the window that had the focus last, as a preview the next file takes the place of, unless it is kept; a file the Editor holds for the session tab on show opens there instead, so it gets no second tab.
A window a file is sent to comes forward without being given the focus, so the keys stay where they were.
Back to the main window always opens the file in the main window's Editor.
A window keeps its own picks, as before, and has no split; nothing of it is kept across a restart.

## Why

A second screen with one file at a time made the window feel half-made: a file to compare with meant a window for each, and nothing could gather the files of a piece of work there.
Tabs in the window need the files to belong to something other than a session tab; they belong to the window, as the files on a second screen belong to that screen rather than to whichever session the main window shows.
Sending a file to the window while the main Editor is out of sight is what makes the window useful from the Explorer: opening a file from there would otherwise open the drawer over the session and leave the second screen idle.
One tab per file across the windows keeps the rule the split already holds to: a file shown twice would raise which of the two a step or a reload means.
It holds for opening a file, not for every way a tab can change: the Editor's files are per session tab, so another session's set may hold a file a window holds, and a step with `j` or `k` moves within its own window.
The drag goes through main because each window draws its own tab strips, and a strip's drag never reaches another window; a probe on WSLg (decided 2026-12-06) showed that the window a drag starts in hears the release over another window, and that main's pointer position and the windows' bounds agree there.
The focus stays where it was because a file sent from the Explorer is usually one of several looked at in a row, from the main window's keys.

## Turned down

- A window per session, holding that session's files: a window for each session in play, and a file of two sessions in two windows.
- A window marked "Open new files here" by a button in its head, rather than the last focused: one more control, for a choice the focus already makes.
- Every file sent to a window kept, rather than the preview rule: the window would fill up with files only glanced at, where the main Editor does not.
- A tab let go of outside every window of the app opening a window of its own, as a browser tears a tab out: a drop that misses would open windows nobody asked for; Move to new window does it on purpose.
