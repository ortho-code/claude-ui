# A row acts from one part

- **Date:** 2026-12-02
- **Area:** [UI conventions](../architecture/ui-conventions.md#ui-conventions)

## Decision

A session row and a list panel's row do their press, opening a session or a row's verb, only from their title and the lines under it.
The row lights on hover as before, and the title underlines while the pointer is on the part that acts, outside the marks inside it.
A mark that only informs, such as the scheduled clock or the set-aside mark, the dot when it has nothing to mark, and the room around the parts do nothing when pressed.
A press that dragged the pointer and left text selected inside the part does nothing, so a drag across a title selects its words; a Shift+press still acts, and a double click on a word still opens on its first press.
In bulk mode a press ticks a row from the same part, or from its box.
A finished session's row, which a press does not open outside bulk mode, and a row whose folder is gone, where a press only says why, do not underline.
The Explorer's rows are pressed anywhere on them, as a file tree is.

## Why

A pill that only shows something on hover and a pill that opens a list looked alike, and a press on the first opened the session, so a row gave no way to tell what a press would do.
Under WSLg the pointer can stay an arrow everywhere, so the part that acts has to be drawn, not only shown by the cursor.
Waiting to see whether a second press follows, to tell a double click from a press, would slow every open.

## Turned down

- The row keeps opening from anywhere, and only the marks that inform stop the press: the smallest change, but the row's blank room still opens.
- An Open control on each row: clearest, but one more button on rows already crowded with marks.
- A stronger fill on the part that acts, alone or with the underline: two fills on one row read as noise.
- The title turning the accent colour as well as underlining: the accent marks a live session on a row.
- An Open word appearing after the title: it takes room from the title, which is already cut.
