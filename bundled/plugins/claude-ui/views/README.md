# claude-ui/views

A plugin the app ships that carries the views of the session list beside the app's own, Everything: written as a view of your own would be, so they can be switched off, copied or changed.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/views`, and the session list then offers Everything and any view of yours.
`views` in `settings.json` changes one by its full id, such as `{ "claude-ui/views/now": { "sections": { "not-now": { "name": "Later" } } } }`.

## Its views

| Id | What it lists |
|---|---|
| `claude-ui/views/unfinished` | The sessions you have not finished, by project and group, last worked on first, each parent's children under it, and the pins plugin's pinned ones first in each group: where a list starts. |
| `claude-ui/views/recent` | The same sessions, flat. |
| `claude-ui/views/finished` | The sessions you have finished, by project and group. |
| `claude-ui/views/now` | What calls you and what is in hand: running, needing you, elsewhere, and not now. |

Unfinished floats `is:claude-ui/pins/pinned` and Now's sections hide `claude-ui/pins/pin`, both of `claude-ui/pins`, which the app ships beside it; with that plugin switched off, Unfinished floats nothing and Now hides nothing more.
Now's Not now lists `is:claude-ui/set-aside/set-aside`, by the sort `claude-ui/set-aside/due`, and Now's sections hide its bookmark, all of `claude-ui/set-aside`; with that plugin switched off, Not now holds only the sessions whose reasons do not ask for you now.

A layout or `settings.json` that names one by its bare id, such as `"show": "now"`, is read as its full id, with a note under the window, until a later release.
