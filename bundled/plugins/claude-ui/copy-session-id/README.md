# claude-ui/copy-session-id

A plugin the app ships: Copy session id in a session's menu, on its row, its tab and a panel's row naming it, and on a finished session's menu.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/copy-session-id`.

## What it adds

- **Copy session id**, in the menu's `copy` place: the item shows the first eight characters of the session's id, and a press copies the whole id to the clipboard and says so.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since nothing else would load a plugin that only adds to a session's menu, and registers the item with `app.actions` ([Actions on a session](../../../../docs/plugins.md#actions-on-a-session)) as the action `copy`, whose full name is `claude-ui/copy-session-id/copy`.
The copy goes through `app.look.copyText`, the app's own copy, so its toast reads as every other copy's.
