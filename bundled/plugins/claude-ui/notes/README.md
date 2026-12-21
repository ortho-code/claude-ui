# claude-ui/notes

A plugin the app ships: a note on a session, a line or a few of where it stands, shown on its row and found by the filter.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/notes`, and its notes stay kept for when it is switched on again.

## What it adds

- **Add note…**, or **Edit note…** once the session has one, in a session's menu, after the parent items, and on a finished session's menu: it opens the app's prompt with the note, and saving it empty removes it.
- **The note's mark**, on a session's row and on a panel's row naming it, never on its tab: hovering it shows the note, and a press edits it.
  A section of a view leaves it out with `claude-ui/notes/note` in its `hides`.
- **The note in a row's tooltip**, in full, and its first line in the header of the session's menu.
- **`has:claude-ui/notes/note`**, the sessions with a note, as a pill, **Noted**, and the note's words found by a free word in the filter.
- **Set aside…**'s line of where a session stands is its note, while this plugin is in force.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since the marks and the menu item would otherwise wait for something to load it.
A note is kept beside its session by the app, as `{ "text": "…" }` ([Data per session](../../../../docs/plugins.md#data-per-session)), so it goes when the session is deleted and stays while the plugin is switched off.
The manifest declares the session field `note` over `/text`, which gives the query its `has:` value, its free words and the pill, and the mark `note`, which its window code draws through `app.marks`; the menu item is the action `note` in the `organise` place, through `app.actions`.
Notes the app kept itself before it shipped this plugin moved into it at the first launch of that release.
