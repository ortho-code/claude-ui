# claude-ui/history

A plugin the app ships: the history of a session beside claude's terminal, every request and claude's replies read from its transcript, with pins and a bar to find them by, so you can read back what claude's own screen no longer shows.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/history`, and its pins stay kept for when it is switched on again.
Switched off, the terminal area has no bar beside it, a tab with no claude offers only what starts it, and Ctrl+Shift+↑ and ↓ go on to claude.

## What it adds

- **The history**, in the drawer over the terminal, or standing over the pane of a tab with no claude behind it, opened from the bar beside the terminal, its foot arrow, a cold tab's Show history, or Ctrl+Shift+↑ for your last request ([The history](../../../../docs/guide/sessions.md#the-history)).
- **Pins** on a request or one of claude's messages, and a switch in its head between every request and the pinned ones.
- **A session's older copy**, read-only in its history, from a switch in its head.
- **The older-copy mark**, two pages on the row of a session whose transcript replaced an older copy of it, saying what the copy holds that the history lacks; a press reads the newest copy, and on a finished session it only says so.
  A section of a view leaves it out with `claude-ui/history/older-copy` in its `hides`.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest) and registers the terminal area's transcript reader through `app.transcriptReader` ([A transcript reader](../../../../docs/plugins.md#a-transcript-reader)): the terminal area places it, opens and closes it, and hands it Ctrl+Shift+↑ and ↓, and the history draws the conversation.
Its main code reads a transcript, and an older copy of one, with the app's own reads through the plugin kit, `readHistory` and `readCopy`, which hand back only what was appended since the last read, and keeps the pins in its data folder, `pins.json`.
The older-copy mark is its mark `older-copy`, through `app.marks`; its press shows the session's tab through `app.terminalArea.showTab`, and a link in a reply opens through `app.openers.openLink`, as one claude prints in its terminal does.
The pins the app kept itself before it shipped this plugin moved into it at the first launch of that release.
How it reads a transcript, draws an exchange, and works its bar is in [In-session history](../../../../docs/architecture/history.md).
