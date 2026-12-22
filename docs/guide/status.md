# Status and what needs you

## The dot

- Every session has a status dot, driven by Claude Code hooks scoped to the sessions the app launches: working, at its prompt, waiting for you, working in the background when a turn ends with work it started still running, and hollow when its claude is not running.
- A dot can be marked read while it shows at its prompt, waiting or needing you and its session is not finished.
  A new status from claude, a new reason the session needs you, such as a change of a link it has, or the day you set it aside until coming, makes it unread again.
- Which state a dot shows when several hold, and how each status, category and type is drawn, are yours to set, as `strength` and `looks` in [Settings](settings.md); the dot's tooltip lists every state that holds.
- The project switcher counts the sessions in other projects that need you, and a group's jump menu, the tab bar's fold and a panel's icon roll the dots of what they hold up into one.

## What needs you

A session marked as needing you has a mauve dot on its row and its tab, saying why on hover, such as that it was running when the app quit, also when the app ended without quitting.
The mark stays through a resume and a restart until you act on the session, such as typing a prompt there, closing its tab, leaving claude yourself, a `/clear`, marking it finished, or choosing Clear needs you in its kebab, and a click on the dot only marks it seen.
A reason a plugin's link gave can also go by itself, once its plugin no longer says what gave it, where its type says so (below).

Each reason a session is marked as needing you for is of a type, and each type belongs to a category.
The app's own categories and types:

| Category | Types |
|---|---|
| `your-turn` | `claude.asks`, `claude.ready` |
| `back-to-work` | none of the app's |
| `look-again` | none of the app's |
| `reminders` | `app.was-running` (it was running when the app closed) |
| `finish-up` | none of the app's |

A plugin adds types to these categories for its own kinds of link, or that its code marks, and categories of its own ([Needs-you types](../plugins.md#needs-you-types)), as the plugins the app ships do, the pull-requests plugin its `claude-ui/pull-requests/ready-to-merge` and the set-aside plugin its reminder under `reminders`, `claude-ui/set-aside/reminder`, when the moment you set a session aside until comes ([Plugins the app ships](shipped-plugins.md)), and while that plugin is in force, `needsYou` changes or switches them off like the app's, by their full names, the plugin's name before their own id.

`needsYou` in `settings.json` changes one by its id, `{}` until you choose otherwise:

```jsonc
"needsYou": {
  // Being marked for a session that was running when the app quit is not needed here.
  "app.was-running": { "enabled": false }
}
```

`"enabled": false` switches a type off, or a whole category with all its types, and the marks it already made go; a type can also take another `label` or `category`, and a category another `label` or `order`, which take effect once something shows them.

A plugin's type is a query over one link of its kind, in the same words as the [query field](queries.md): `"when"` says the state that marks a session once a link it has comes into it, `"from"` the state the link must have been in first, and `"settles"` whether a reason also goes by itself once the link is no longer in that state, `"stops-matching"`, or stays until you act, `"stays"`.
A type fires only for the `roles` it lists, your role on the link, as its plugin knows it.
Every reason, whatever its type says, also goes when you act on the session, when its type is switched off, and when the same link's next change marks the session, which replaces it.
`needsYou` changes a type's `when`, `from`, `settles` and `roles` by its id like any field, and Settings names a query that does not read; a change to a type marks nothing by itself, only a link that comes into the state afterwards does.
Every field you leave out stays as the app or the plugin ships it, so a later version's change to it still reaches you; an entry of `needsYou` with a mistake is left out, its category or type then as it ships, while the other entries are used, and Settings names the mistake in its Needs you section.
That section lists every category and type as they stand, each with its id and its look, which are off, which roles a plugin's type fires for where it fires for only some, and which fields `needsYou` changed; Settings' Appearance section lists the strength order in force the same way.
A category that has no type to mark with, such as one only a plugin you switched off fills, is left out of both until it has one again, unless `needsYou` changes it.
Claude asking and claude ready are shown by its dot whatever these say.
