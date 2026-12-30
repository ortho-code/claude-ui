# Panel types of your own

A folder under `panel-types/` in the config folder is a panel type, named after the folder, which the layout file then uses like any built-in type.
A plugin carries panel types the same way, each a folder its `plugin.json` lists in `panels`, named after the plugin and the folder, such as `acme/todo/todo` ([Plugins of your own](plugins.md)); where such a type differs, this document says so.
`panel-types/` is going: it still works, with a note under the window naming the types read from it, and a later release stops reading it ([Moving a type into a plugin](#moving-a-type-into-a-plugin)).
A type is shared by copying its folder, and a type you were sent runs as you, as a script you run yourself does, so read it before you drop it in.
Everything a panel does beyond running its script — opening a link, starting a Claude session — is something you press.

This document is the contract a type is written against: what goes in its folder, what its script is given and prints, and what the app does with it.
A test holds it to the app's own checkers, so a field named here is one the app reads, and one the app reads is named here.

## A type's folder

```
panel-types/commits/
  panel.json     what the type is
  list.mjs       the script it runs
  to-list.mjs    whatever else the script needs
  tests/         its own tests, apart from the code
```

The folder's name is the type's name: lowercase letters, digits, hyphens and underscores, starting with a letter or digit.
A folder named like a built-in type (`sessions`, `claude`, `command`, `terminal`, `session-view`) is not read, and a note under the window says so.
A type a plugin carries is named after its plugin and the last folder of the path its `panels` lists, such as `acme/todo/todo`, so it never meets a built-in's name; it is shared with its plugin, not by copying its folder alone.

## The manifest

### `panel.json`

One JSON object, which may carry comments (`//` and `/* */`) and trailing commas, as every file in the config folder may.

| Field | Meaning |
|---|---|
| `version` | Required, `1`: the one shape this version of the app reads. |
| `kind` | Required: what kind of panel the type is. |
| `title` | What a panel of the type is called when its layout entry gives no `title`, never empty; the entry's id without either. |
| `icon` | Its icon on a strip of icons, by name from the app's set (see [the layout file](guide/layout.md#the-layout-file)); its kind's without one, and in place of one this version does not have, which is noted: `list` for a `list` type, `command` for a `command` type, `list` for a `window` type, and `list` while the manifest has a mistake. |
| `run` | Required for a `list` or `command` type, and not given for a `window` type: the script, a path relative to the type's folder and inside it, and executable; in a plugin, a `.js` or `.mjs` file, which need not be executable. |
| `interval` | For a `list` or `command` type: how often a panel of the type runs again on its own, as `30s`, `5m` or `1h`, from `10s` to `24h`; without one it runs only at the other moments [What the app does with it](#what-the-app-does-with-it) lists. |
| `options` | Settings of the type's own, which a layout entry gives under `options` and the script gets as variables. |
| `bare` | For a `window` type: `true` when its panel draws its own header, so the layout draws none; `false` without it. |

`kind` is one of: `list`, `command`, `window`.
A `list` type's script prints a list, and the app draws it; a `command` type's prints text, which the app shows as a `command` panel shows what its command printed ([A `command` type](#a-command-type)).

### An option

| Field | Meaning |
|---|---|
| `name` | Required: lowercase letters, digits and underscores, starting with a letter; the script gets it as `CLAUDE_UI_OPTION_<NAME>`. `cwd`, `interval` and `watch` are the kinds' own and cannot be declared: a `list` and a `command` type take all three, and a `window` type takes `cwd`, the folder its panel looks in. |
| `kind` | Required: what the value is. |
| `fields` | For a `list`: what each item holds, each declared as an option is, by `name` and `kind`; an item is then an object of them. A `list` without `fields` holds texts. `fields` on an option that is not a `list`, or an empty `fields`, is a mistake. |
| `values` | For a `choice`: the texts it may be, each once; required for a `choice`, and a mistake on any other kind. |
| `default` | The value it has while not given, a value of its `kind`, which the script gets in its place; required for an `on-off`, optional for every other kind, and without it an option not given is not handed. A list's field has none. |
| `words` | What Settings calls it beside its control, its `name` where left out; Settings draws a plugin's own options ([Options](plugins.md#options)), and no panel type's. |

An option's `kind` is one of: `text`, `list`, `on-off`, `number`, `choice`.
A field's `kind` is one of: `text`, `number`.

A `text` is a string, and an empty one is a mistake: leave the option out instead.
A `choice` is one of its `values`, and the script gets it as that text.
An `on-off` is `true` or `false`, and the script gets it as `true` or `false`; a `number` is a JSON number, and the script gets it as JavaScript writes it, such as `2` or `0.5`.
A `list` is an array, never an empty one, of texts or, with `fields`, of objects of those fields; an object may leave a field out, and the script decides what that means, but a field the list does not declare is a mistake, named by where it is, such as `actions[0].buton`.

<!-- checked: manifest -->
```json
{ "version": 1, "kind": "list", "run": "list.mjs", "options": [{ "name": "actions", "kind": "list", "fields": [{ "name": "button", "kind": "text" }, { "name": "prompt", "kind": "text" }] }] }
```

A mistake in `panel.json` is named where each panel of the type would be, every mistake at once, and the panel does not run.
A field the app does not read is noted and ignored, so a manifest written for a later version still works here.

## In the layout

The layout file uses the type by its name, and its entry's `options` take the type's own and the kind's:

```json
{ "id": "commits", "type": "commits", "options": { "count": "10", "interval": "5m" } }
```

`cwd` is where the script runs: without one, where the active tab's session works, the checkout picked for it from its worktree list or else the checkout it last changed a file in, or the selected project's root when no tab is open, which the panel's header names; an absolute path or one under `~/` is fixed, whatever is selected; a relative one is under that same folder, so it follows the project.
A `list` is written as one, here for the `actions` declared above:

```json
{ "id": "stories", "type": "stories", "options": { "actions": [
  { "button": "Research", "prompt": "/research {id}" },
  { "button": "Autopilot", "prompt": "/autopilot {id}" }
] } }
```

`interval` overrides the manifest's.
`"watch": "git"` runs the panel again when the git working tree of the folder it runs in changes, as a `command` panel's does (see [the panel types](guide/layout.md#the-panel-types)).
`"watch": "sessions"` runs it again when the sessions file (below) would say something else than it said to the last run, once nothing more has changed for 2 seconds.

## What the script is given

It runs through your login shell, the same one your sessions run in, so `PATH` is the same; in the folder `cwd` says; with stdin closed; with `NO_COLOR=1` and `TERM=dumb` set; and with these variables.
A type a plugin carries runs on the app's own Node instead, with the app's environment rather than your login shell's and `ELECTRON_RUN_AS_NODE=1` added, which an Electron program it starts inherits, and only while its plugin is in use; the rest holds as for any type.

### Variables

| Variable | Value |
|---|---|
| `CLAUDE_UI_PROJECT_ROOT` | the repo root of the active tab's session, else of the selected project; empty without either |
| `CLAUDE_UI_CWD` | the folder the script runs in |
| `CLAUDE_UI_SESSION_ID` | the active tab's session, empty without one |
| `CLAUDE_UI_CONFIG_ROOT` | the config folder |
| `CLAUDE_UI_OPTION_<NAME>` | each option the type declares that the entry gives or that has a default, by its name in capitals (the kind's own, `cwd`, `interval` and `watch`, are not given): a `text` as it is written, an `on-off` as `true` or `false`, a `number` as JavaScript writes it, a `list` as JSON, such as `[{"button":"Research","prompt":"/research {id}"}]`, which a script reads with `JSON.parse(process.env.CLAUDE_UI_OPTION_ACTIONS ?? '[]')` |
| `CLAUDE_UI_VIEW` | for a `list` type, the view on show, by id, among the list's `views` (below): the one picked in the panel's header or as its layout entry's `view`, else the first; before the panel has printed a list since it was last mounted, the pick as it stands, empty without one; and empty for a list offering no views |
| `CLAUDE_UI_CONTROL` | a file of the run's own, to say when it runs next (below); unset in the rare run whose file could not be made, which the log names |
| `CLAUDE_UI_SESSIONS` | for a `list` type, a file of the run's own holding the sessions the app has (below), removed when the run ends; unset in the rare run whose file could not be made, which the log names |
| `CLAUDE_UI_PLUGIN_DATA` | for a type a plugin carries, the plugin's own data folder, the one its links script gets ([Plugins of your own](plugins.md#variables)); unset for any other |

`CLAUDE_UI` itself is not set, so a `claude -p` the script runs is not taken for one of the app's sessions.

What a `list` type's script prints on stdout is the list, and nothing else may be there: what your shell's startup files print never reaches it.
What it writes on stderr is kept, and its last lines are what a failure quotes.
A run that exits other than 0 has failed; so has one still going after 30 seconds, which is stopped, and one printing 1 MB or more in all.

### A `command` type

A `command` type's script prints text, which the panel shows as it comes, as a `command` panel shows what its command printed: in a monospaced block, colour codes taken out, and on its interval the text on show kept until the run ends.
What it writes on stderr is shown with it; in a type a plugin carries, the two arrive as two streams, so a line written to each at once may show in either order.
It takes `cwd`, `interval` and `watch` as a `list` type does, `watch` taking `git` alone, and `CLAUDE_UI_CONTROL`'s `next`; it is given no view and no sessions file.
A run that exits other than 0 has failed, and the panel says so in its header, with the text it printed still on show; the 30-second and 1 MB limits hold as for a `list`.

### A `window` type

A `window` type is a plugin's alone: its plugin's window code draws its panels ([Plugins of your own](plugins.md#window)), so it runs no script and takes no `interval` or `watch`; it takes `cwd`, the folder its panel looks in, whose value is checked as a `list` type's is and which its panel's host resolves (`host.prepare`), and the options its manifest declares, checked as any type's are.
The layout knows the type, its title, icon, options and `bare`, from its `panel.json` before any of the plugin's code has loaded; a panel of it loads that code as it mounts, and the plugin draws it in its body, handed the entry's options.
A plugin whose code is not loaded, does not register the type, or throws drawing it, has its panel say so in its place; its plugin's code loaded again draws the panel afresh, and its code taken out takes the drawing away.

### Saying when it runs next

`CLAUDE_UI_CONTROL` names a file of the run's own, empty when it starts, which the script may write `name=value` lines to; the app reads it when the run ends.
A file rather than a line in what it prints, since that is often somebody else's text, which could carry such a line.

| Name | Meaning |
|---|---|
| `next` | When the panel runs again on its own, counted from this run's end: a duration from `10s` to `24h`, as an `interval` is, for that one run in place of the interval, or without one; or `off`, for no run on its own until something else runs it. |

```sh
# Every minute while the working tree has changes, every hour once it is clean.
if [ -n "$(git status --porcelain)" ]; then echo "next=1m"; else echo "next=1h"; fi >> "${CLAUDE_UI_CONTROL:-/dev/null}"
```

A run that writes nothing leaves the next run to the `interval`.
A `next` under `10s` runs at `10s` and one over `24h` at `24h`, each with a note (`0s`, as in an `interval`, is not a duration); a line that is not `name=value`, a name the app does not read and a last `next` it cannot read are each a note on the group's note line while the panel is on show, and none of them is acted on.
Only the last `next` counts, and only the file's first 4 KB is read: an earlier `next` and anything past that are not.

### The sessions

`CLAUDE_UI_SESSIONS` names a file holding one JSON object, `{ "version": 1, "sessions": [...] }`: every session the app has that is not finished or being deleted, a new session's tab included before its transcript is listed, each once and in the order of their ids, as they were when the run started.
It is data, not words: what a reason or a status is called on a row is the type's to say.
A row keeps a session's title and dot current between runs through a live value and its `session` (below), so the file is for choosing the rows.

| Field | Meaning |
|---|---|
| `id` | The session's full id, as a live value, an item's `session` and `open-session` take it. |
| `title` | What the app calls it, as a live value's `title` says it when the run starts. |
| `project` | Its project's folder, the repository's root. |
| `group` | Its group, `{ "id", "name" }`, or `null` for none. |
| `status` | What its claude last said: `busy`, `ready`, `background` (the turn has ended and work it started still runs), `waiting` or `closed`; `null` when it has said nothing, as for a session the app did not start, and once its claude has gone, its tab closed or no longer running, unless its end is reported after that, which is `closed`. |
| `read` | Whether its dot was marked read. |
| `asks` | Whether it asks for you now, by the rule its dot and the project switcher's count follow: claude waiting for you or ready, or a needs-you reason that is not `muted`, where that is what its dot shows in the strength order, and it is not marked read. |
| `running` | Whether a tab holds it with its claude running, whatever claude last said: false for a session without a tab, or whose claude has gone. |
| `rank` | Where its claude's status and its reasons put its dot in the strength order, the `strength` setting with the categories, lower first, read or not, so a type can sort as the app does; a tab's `stopping` is left out. A session with no status ranks as `closed`, and one whose claude last said something the order does not name, with no reason over it, is `null`. The numbers only order: they move whenever the order does. |
| `muted` | Whether a plugin's hold, such as its set-aside mark's, holds back its reasons (below); its rank then gives way to claude's status, unless that is `closed` or there is none, as its dot does. |
| `needsYou` | Why it is marked as needing you, a reason each, strongest first, as the app ranks them, and empty when it is not (below). |
| `setAside` | Deprecated, kept for this version of the sessions file, until its next: its set-aside mark, `{ "due", "at" }`, from the set-aside plugin the app ships while that plugin is in use: when it comes back as needing you, `null` for whenever, and when it was set, both as epoch milliseconds; `null` when it is not set aside, or while that plugin is not in use. |
| `links` | Its links of the plugins' kinds ([Plugins of your own](plugins.md)), such as the tickets it names, kind by kind, in the order the plugins tell of them, each `{ "kind", "key", "label", "opens", "role", "settled", "facts" }`: `opens` is `{ "url" }` or `{ "file", "line" }`, `line` `null` for none; `role` is the session's role on it and `settled` whether it is settled, each `null` where not known; `facts` holds what its plugin last told of it, by field, each value as told, such as `{ "state": ["open", "approved"] }`, and is `{}` while the plugin cannot tell. |

A reason in `needsYou` has a `type`, the `category` that type belongs to, and `at`, when it was marked, in epoch milliseconds; `category` is `null` for a type the app has no category for; a reason marked for a link names it in `link`, `{ "kind", "key" }`, as `links` gives it.
The app's categories are `your-turn`, `back-to-work`, `look-again`, `reminders` and `finish-up`, with each plugin's in use placed among them by its own order, such as the pull-requests plugin's `claude-ui/pull-requests/ready-to-merge` after `back-to-work`, in that order unless `strength` names a category or `needsYou` in the settings changes a category's `order`; `rank` and the order of `needsYou` follow the order as it then stands.

| `type` | `category` | Meaning |
|---|---|---|
| `app.was-running` | `reminders` | It was running when the app last closed; `how` says how the app closed: `quit`, `ended` without quitting, or `unknown` when the app cannot say. |
| a plugin's type, by its full name, such as `acme/tickets/ticket.blocked` | its own | A link of the plugin's kind came into the state the type asks for, or, for a type its code marks, what that plugin says, such as `claude-ui/set-aside/reminder` in `reminders`: the moment it was set aside until has come, and it needed you for nothing else then, `at` being that moment; the plugins the app ships add types of their own ([Plugins the app ships](guide/shipped-plugins.md)). |

A plugin's type names its link in `link`, by its key as the plugin gives it, and marks a session only for your roles on the link that its file lists ([What needs you](guide/status.md#what-needs-you)).
Several changes found in one look at a link are a reason each, with the same `at`, such as `acme/tickets/ticket.failing` and `acme/tickets/ticket.review` together; the app names them on one line, "ticket T-7 · Its title — has failing checks, is ready for review", strongest first as the kind's standing rules name them.
Claude asking you something or being ready are types too, `claude.asks` and `claude.ready` in `your-turn`, but they are never in `needsYou`: `status` and `read` say them.

`needsYou` lists every reason, also those a plugin's hold holds back, which `muted` says: a set-aside mark holds them all back while every one came before it was set, or at that moment, so one newer reason shows them all, and with the set-aside plugin's option `news` at `wait` it holds them all back whatever their time, until its day, or for a mark set aside whenever until it is taken off.
A set-aside mark whose moment has passed shows here until the set-aside plugin has turned it into a reminder: at that moment while the machine is awake, and within the hour of waking when it slept through it.

## What the script prints

One JSON object:

<!-- checked: list -->
```json
{ "version": 1, "badge": 2,
  "sections": [
    { "empty": "Nothing waiting on you.", "items": [
      { "key": "org/repo#1", "text": "Fix the login redirect", "press": { "open-url": "https://github.com/org/repo/pull/1" }, "tone": "attention",
        "detail": [
          ["#1", "3d", "someone"],
          [{ "text": "Login revamp", "press": { "open-url": "https://example.com/epic/9" }, "tooltip": "Its epic" }, { "text": "blocked", "tone": "danger" }]
        ],
        "actions": [{ "label": "Review", "session": { "prompt": "/review 1", "name": "Review #1", "link": { "kind": "claude-ui/pull-requests/pr", "url": "https://github.com/org/repo/pull/1" } } }] }
    ] },
    { "title": "Blocked", "shut": true, "items": [] }
  ],
  "notes": ["Could not read team membership."] }
```

### The list

| Field | Meaning |
|---|---|
| `version` | Required, `1`. |
| `badge` | A count on the panel's icon and beside its title: a whole number, 0 or more. |
| `views` | The ways the script can print the list, such as flat or as a tree: with two or more, the panel's header shows a switch between them, and a pick runs the script again with it as `CLAUDE_UI_VIEW`. |
| `compact` | `true` draws the rows without the card around each, for a list scanned many rows at a time; a row's text is then cut short to one line, so put the rest in its `tooltip`, and leave out `detail`, whose lines still go under it. |
| `separator` | What goes between the parts of each line of a row's `detail`: ` · ` without one; an empty one sets them side by side. |
| `buttons` | How many of a row's `actions` show as buttons, a whole number, 0 or more: `1` without one, so a row shows its first action as a button and the rest in a menu behind a ⋮ after it; `0` puts every action in the menu. |
| `sections` | Required: the sections, in order. |
| `notes` | Sentences for the line under the panel, shown while the panel is the one on show in its group. |

### A view

| Field | Meaning |
|---|---|
| `id` | Required, unique among the list's views: what the script is given as `CLAUDE_UI_VIEW`, and what a layout entry's `view` names; lowercase letters, digits, hyphens and underscores, starting with a letter or digit. |
| `label` | Required: what its button in the switch says when hovered. |
| `icon` | Required: its button's icon, by name from the app's set as a panel's `icon` is; one this version does not have is a mistake in the list, where a panel's is only noted. |

The first view is the one shown until another is picked.
A pick is kept for the panel on this machine, as a group's picked panel is, and its layout entry's `view` says which one it shows without one, an edit of it showing from the panel's next run.
An entry naming a view the list does not offer is a note on the group's note line while the panel is on show, and the list's first view shows until another is picked.

### A section

| Field | Meaning |
|---|---|
| `title` | A heading, which folds the section away and back. |
| `shut` | `true` starts it folded; on a section without a `title` it is a mistake, since only a heading can fold. |
| `tooltip` | What hovering its heading shows, such as all of what the title shortens, its line breaks kept; on a section without a `title` it is a mistake, since there is no heading to hover. |
| `empty` | What it says when it has no items. |
| `items` | Required: its rows, in order. |

### An item

| Field | Meaning |
|---|---|
| `key` | Required, unique in the list: what a session started from the row is remembered by, so keep it the same for the same thing from one run to the next. |
| `session` | The session the row is, by its full id, as `open-session` takes it: its status dot shows before the row's actions, in place of the dot of a session the row started, and the session's menu is behind the row's ⋮, the row's actions beyond its buttons first in it. |
| `lead` | A short mark before the text, such as a letter for a kind of thing, in a column of its own so the texts after marks of one length line up. |
| `leadTone` | The lead's colour, from the same words as `tone`: the colour a tone puts on a row's edge, the grey of the `detail` for `normal`, and dimmed for `muted`. |
| `text` | Required: the row's first line. |
| `cut` | Where `text` too long for its line is cut short: at its end, or at its start, which keeps its end in view, such as a path's file name; a text cut at its start keeps to one line. |
| `trail` | A short text at the end of the first line, such as a count, which the text gives way to. |
| `tooltip` | What hovering the row's first line shows, such as all of what that line shortens, its line breaks kept; it shows on hover alone, so it says more about what the row shows, never what the row is there to tell. |
| `detail` | Lines under the first, smaller: an array of lines, each an array of parts (below), drawn in order with the `separator` between them. |
| `separator` | What goes between the parts of its own `detail` lines, in place of the list's; a row it holds takes the list's, not this. |
| `press` | What a press on the row's text or the lines under it does: a verb (below); the rest of the row, outside its buttons and marks, does nothing. |
| `tone` | How the row is marked. |
| `actions` | What the row offers, at its end: the first as many as the list's `buttons` says as buttons, in order, and the rest in a menu behind a ⋮ after them, by their `label`. |
| `children` | Rows under this one, as items, drawn a step further in, which it folds away and back from a chevron, or from a press on its text or the lines under it, outside its parts with a `press` or a link, when it has no `press` of its own; a section's count counts the rows that hold none. |
| `shut` | `true` starts the row folded; on a row without `children` it is a mistake, since they are what it folds. |

`tone` is one of: `normal`, `attention`, `positive`, `muted`, `danger`.
`attention`, `positive` and `danger` mark the row's leading edge in the waiting, ready and failed colours (yellow, green and red), and `muted` dims it.

`cut` is one of: `end`, `start`.
`end` is what a row without one gets.

### A text

`text`, `lead`, `trail` and `tooltip` of an item, and `text` and `tooltip` of a part, are each a string, or a list of pieces drawn one after the other, each a string or a live value (below).
A live value is filled in by the app from a session it has, and kept current between runs without running the script, so a row can say what a session is called now:

<!-- checked: list -->
```json
{ "version": 1,
  "sections": [
    { "items": [
      { "key": "b03e5cdc", "session": "b03e5cdc-8f1e-4a2b-9c3d-5e6f7a8b9c0d",
        "text": ["Review: ", { "session": "b03e5cdc-8f1e-4a2b-9c3d-5e6f7a8b9c0d", "field": "title", "else": "ticket T-36515" }],
        "detail": [[{ "text": "T-36515 done", "tone": "positive" }]],
        "press": { "open-session": "b03e5cdc-8f1e-4a2b-9c3d-5e6f7a8b9c0d" } }
    ] }
  ] }
```

A list of pieces is never empty, and a required one is never only spaces.
A string is only ever its own words: nothing inside one is read as a live value, so text the script passes on, such as an issue's title, shows as it is.

### A live value

| Field | Meaning |
|---|---|
| `session` | Required: the session's full id, as `open-session` takes it. |
| `field` | Required: what of the session it says. |
| `else` | What it says when the app has no session of that id, never empty; "Unavailable" without one. |

A live value's `field` is one of: `title`.
`title` is what the session is called everywhere in the app.

### A row's session

The dot of the session an item's `session` names shows the session's status as the session list's dot does, and hovering it names the session and its state.
A press on it marks the session read, or unread again, wherever a press on its dot in the session list would: claude waiting, ready, or a needs-you reason; on a dot with nothing to mark, such as a session at work, a press does nothing.
For a session the app does not have, the row shows no dot.
The plugins' marks of the session show beside the dot, as on its row in the session list, such as the note's while it has one: the note on hover, and a press opens it to edit.

### A part

A part of a `detail` line is a string, or an object:

| Field | Meaning |
|---|---|
| `text` | Required: what it says. |
| `press` | What a press on the part does, in place of what the row's does: a verb (below); a part with one is drawn as a link is. |
| `tooltip` | What hovering it shows; the app adds nothing to it, so a part that wants to show where its link goes says so here. |
| `tone` | Its colour, from the same words as a row's `tone`: the colour a tone puts on a row's edge, and dimmed for `muted`; a link takes it in place of a link's own colour. |

A string is a part with that `text` alone, so `["#1", "3d"]` and `[{ "text": "#1" }, { "text": "3d" }]` are the same line.
A line is never empty, and a part's text is never empty or only spaces: either is a mistake in the list.
Leave out a part with nothing to say, and no separator is drawn for it.

### An action

| Field | Meaning |
|---|---|
| `label` | Required: the button's word. |

And one verb, which is what pressing it does: `{ "label": "Copy id", "copy": "b03e5cdc" }`.
An action whose verb this version does not have is left out.

### A verb

What a press does is said the same way for an action, a row's `press` and a part's `press`: an object with one of these fields.

| Field | Meaning |
|---|---|
| `session` | Start a Claude session, as an object (below), from the app's own dialog. |
| `open-session` | Go to a session the app has, by its id, switching project when it has to. |
| `open-url` | Open an http or https link in your browser. |
| `copy` | Put a text on the clipboard: a string, or an object (below) to say what the app says once it is copied. |

Two verbs this version has on one object are a mistake in the list.
A `press` whose verb this version does not have counts as no `press`, so the row does what it does without one.

### A `session`

| Field | Meaning |
|---|---|
| `prompt` | Required: the session's first prompt, which a slash command such as `/review 1` runs as. |
| `name` | The session's name; the app's own new-session label without one. |
| `link` | A link of a plugin's kind the session is about, the kind by its full name, as `{ "kind": "acme/tickets/ticket", "url": "https://tracker.example/T-12" }`: a new session started from the row is held to it, and the plugins of that kind are handed it with the session, in `held`, so they can show it from then on ([The records](plugins.md#the-records)). For a pull request the kind is `claude-ui/pull-requests/pr` and the `url` its page: once the session's first prompt is in its transcript, before claude has acted on it, a plugin that prints that page, as the github plugin does a GitHub one, shows its PR mark, and a change to it that needs you marks the session, as for the PRs it works on. Continuing a session the row started holds it to nothing. A `kind` that is no full name, or a `url` that is no http or https link, is a mistake in the list. |
| `pr` | Going, and read until a later release, under a note in the panel: a pull request's page, which is a `link` of kind `claude-ui/pull-requests/pr` with that `url`. |

### A `copy`

| Field | Meaning |
|---|---|
| `text` | Required: what goes on the clipboard. |
| `confirm` | What the app says once it is copied, never empty, since a copy always says so; "Copied." without one. |

Everything the app draws from the list is text, never markup.
A list that breaks a rule is not drawn in part: the panel says it is unavailable, naming every mistake by where it is.
A field the app does not know is ignored, so a script written for a later version still draws here.

## What the app does with it

A panel runs its script when it is first shown, or with an interval as soon as it is placed, shown or not; on Refresh; when you switch project or tab if its folder moves with them and it has run before; and on its `interval`, when its last run said (`next`, above), or when what it watches changes, any of which also runs while it is out of sight so the count on its icon stays current.
A run that fails, or prints something that is not a list, never shows as an empty list: with a list already there, the list stays under a line saying when the run failed and why, which a press unfolds to what the script wrote on stderr or the list's mistakes; without one, the panel says it is unavailable, quoting stderr for a run that failed and every mistake for a list that breaks a rule.
Before the first run has ended it says it is waiting.

A `session` opens the app's own dialog, which says which panel asks and about what: the project, the one the panel runs in first; the group, the one last picked from that panel there first; the name and the prompt, both to change.
Nothing starts until Start.
An `open-session` naming an id the app has no session for says so, as one finished or whose folder is gone says why it cannot open.
A row that started a session shows that session's status dot, unless it names a `session` of its own, and pressing it goes to the session; with several, it offers them all.
Pressing it again offers to continue the latest session instead, which is resumed with the prompt when it is stopped and brought into view without it when it is running.

Which session a row started is kept by the app, on this machine, in `panel-data/` beside its own data: never in the config folder, since a session id means nothing on another machine.
A session that is gone — deleted in the app, cleaned up by Claude Code's own transcript retention, removed by hand — is forgotten there the next time that panel's file is written, and at once when you delete it in the app.

## Versions

`panel.json` and the list each carry a `version`.
What a later version of the app adds is added as new fields, which this version ignores; a change that would break a type written for this version is a new `version`, which this version refuses, saying so.

## Moving a type into a plugin

A type in `panel-types/` moves into a plugin of your own in four steps, in this order, the type's folder itself unchanged:

- Move its folder into the plugin's, anywhere in it, such as `panel-types/commits/` to `plugins/acme/git/commits/`; a plugin is a folder of its vendor's with a `plugin.json` of at least `{ "format": 1, "version": "1.0.0", "title": "Git" }` ([Plugins of your own](plugins.md)).
- List the folder in the plugin's `panels`: `"panels": ["commits"]`.
- Make its script JavaScript, a `.js` or `.mjs` file, which runs on the app's own Node with the app's environment: a script that needs your shell's `PATH` or a folder's tools, such as a token mise sets there, gets what it needs itself, or starts what it needs with `child_process`.
- Name it in the layout by the plugin and the folder, `"type": "acme/git/commits"`, keeping each entry's `id`, so its panels keep which row started which session.

## An example: recent commits

A panel of the last commits of the folder it runs in, with an Explain button on each that asks Claude what the commit changed.
It needs `node` on your `PATH`.

`panel.json`:

<!-- checked: manifest -->
```json
{ "version": 1, "kind": "list", "title": "Commits", "icon": "git", "run": "list.mjs", "interval": "1m", "options": [{ "name": "count", "kind": "text" }] }
```

`list.mjs`, executable:

```js
#!/usr/bin/env node
// The last commits of the folder the panel runs in. What goes wrong goes to stderr with a non-zero exit, which the panel quotes.
import { execFileSync } from 'node:child_process';
import { toList } from './to-list.mjs';

const count = Number(process.env.CLAUDE_UI_OPTION_COUNT ?? 20);
const log = execFileSync('git', ['log', `-${count}`, '--format=%H%x1f%h%x1f%s%x1f%an%x1f%cr'], { encoding: 'utf8' });
console.log(JSON.stringify(toList(log)));
```

`to-list.mjs`:

```js
// `git log` in the panel's folder, as a claude-ui list. Pure, so tests/ can check it without a repository.
export function toList(log) {
  const items = log
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, short, subject, author, when] = line.split('\x1f');
      return {
        key: sha,
        text: subject,
        detail: [[short, author, when]],
        actions: [{ label: 'Explain', session: { prompt: `Explain what commit ${short} changed, and why.`, name: `Explain ${short}` } }],
      };
    });
  return { version: 1, sections: [{ items, empty: 'No commits yet.' }] };
}
```

`tests/to-list.test.mjs`, run with `node --test` from the type's folder:

```js
// node --test, from the type's folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toList } from '../to-list.mjs';

test('a commit is a row, keyed by its hash, with an Explain action', () => {
  const list = toList('3f2a9c1e\x1f3f2a9c1\x1fFix the login redirect\x1fAna\x1f2 hours ago\n');
  assert.equal(list.version, 1);
  assert.deepEqual(list.sections[0].items[0], {
    key: '3f2a9c1e',
    text: 'Fix the login redirect',
    detail: [['3f2a9c1', 'Ana', '2 hours ago']],
    actions: [{ label: 'Explain', session: { prompt: 'Explain what commit 3f2a9c1 changed, and why.', name: 'Explain 3f2a9c1' } }],
  });
});

test('no commits is an empty list that says so', () => {
  assert.deepEqual(toList('').sections, [{ items: [], empty: 'No commits yet.' }]);
});
```

And in the layout, for the ten latest:

```json
{ "id": "commits", "type": "commits", "options": { "count": "10" } }
```
