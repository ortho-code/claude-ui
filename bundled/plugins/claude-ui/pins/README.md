# claude-ui/pins

A plugin the app ships: a pin on a session, which puts it first in its group of the session list where a view floats the pinned, as Unfinished does.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/pins`, and its pins stay kept for when it is switched on again.

## What it adds

- **The star**, at the end of a session's row in the session list or a panel showing a view, before its menu, on every session not finished: outlined, and a press pins the session; filled once it is pinned, and a press unpins it.
  A section of a view leaves it out with `claude-ui/pins/pin` in its `hides`.
- **Pin in list**, or **Unpin** once the session is pinned, in a session's menu, first among the marks you set, before Mark as read.
- **`is:claude-ui/pins/pinned`**, the pinned sessions, as a pill, **Pinned**; a view floats them first in each group with `"floats": "is:claude-ui/pins/pinned"`, which Unfinished, of the views plugin, has.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since the star and the menu item would otherwise wait for something to load it.
A pin is kept beside its session by the app, as `true` ([Data per session](../../../../docs/plugins.md#data-per-session)), so it goes when the session is deleted and stays while the plugin is switched off.
The manifest declares the session field `pinned` over the whole part, which gives the query its `is:` value and the pill, and the mark `pin`, which its window code draws through `app.marks` at the row's end with its icon per session; the menu item is the action `pin` in the `organise` place, through `app.actions`.
Pins the app kept itself before it shipped this plugin moved into it at the first launch of that release.
