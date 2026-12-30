# Plugins of your own

A folder under `plugins/<vendor>/` in the config folder is a plugin, named by its vendor's folder and its own, such as `acme/todo`.
What a plugin can add today is kinds of link: a mark on the rows of the sessions it links, the list that mark opens, an item in a session's options, a pill under Links, a `has:` value, and fields of its own that the query reads from what the plugin knows of each link, drawn the way the app draws the links of the plugins it ships; types of reasons a session needs you for, by its links of those kinds; panel types, which the layout places as it does any ([Panel types of your own](panel-types.md)); views of the session list ([Views](#views)); and code of its own, in the window and on the app's Node, which opens files and pages, draws panels, holds things in the drawer, adds items to a session's menu, marks a session and keeps data beside each session ([Window code](#window-code), [Main code](#main-code)), which `is:` and `has:` values of its own read ([A session field](#a-session-field)).
A script of the plugin's own says which sessions link to what; the app runs it, hands it the records of the transcripts it asks for, keeps what it prints, and draws it.
A plugin is shared by copying its folder, and it runs as you, its scripts and main code on the app's Node and its window code in the window, so read it before you drop it in.

This document is the contract a plugin is written against: what goes in its folder, what its script is given and prints, and what the app does with it.
A test holds its tables of `plugin.json`, the record filters, the control file and what the script prints to the app's own checkers, so a field named there is one the app reads, and one the app reads is named there; another holds the names in the tables of the window API ([Window code](#window-code)) to its types.

## A plugin's folder

```
plugins/acme/todo/
  plugin.json    what the plugin adds, naming every other file the app reads of it
  links.mjs      the script that prints its links
  needs-you/     types of reasons a session needs you for, if any
  panels/todo/   a panel type, a folder each, if any
  views/         views of the session list, a file each, if any
```

`plugin.json` leads: the app reads what it names, by its path inside the folder, and nothing else, so the folder is laid out as its maker likes; `needs-you/`, `panels/<name>/` and `views/` above are a habit, not a rule, which `plugin.json` names as `"needsYou": ["needs-you/todo.due.jsonc"]`, `"panels": ["panels/todo"]` and `"views": ["views/due.jsonc"]`.

The two folders' names are the plugin's name, `<vendor>/<name>`: the vendor is whoever makes it, a person or an organisation, so two plugins of the same name from two makers never meet, and each name is lowercase letters, digits, hyphens and underscores, starting with a letter or digit.
A folder starting with a dot is skipped, and a link to a folder elsewhere is read as the folder, so `plugins/` or a vendor's folder can be a checkout of its own.
The plugins the app ships are of the vendor `claude-ui` ([Plugins the app ships](guide/shipped-plugins.md)), and a `plugins/claude-ui/` folder of yours is not read; nor is a plugin folder straight in `plugins/`, one holding a `plugin.json` without a vendor's folder around it; Settings › Plugins and the log say so for each.

## The manifest

### `plugin.json`

One JSON object, which may carry comments (`//` and `/* */`) and trailing commas, as every file in the config folder may.
A field this version does not read is noted in the log and otherwise ignored, so a manifest written for a later version still loads.
A manifest with a mistake adds nothing, and Settings › Plugins and the log name its mistakes.

| Field | Meaning |
|---|---|
| `format` | Required, `1`: the one shape of this file this version of the app reads. |
| `version` | Required: the plugin's own version, a text of three numbers such as `"1.4.0"`, which `-` or `+` and then letters, digits, dots, dashes or pluses may follow, such as `"2.0.0-beta.1"`; raise it when you give out a changed plugin. |
| `title` | Required: what the plugin is called, never empty. |
| `description` | What the plugin does, in a sentence or two, which the i beside its title in Settings › Plugins opens; without it, none. |
| `author` | Who made it, as a text, shown there too; without it, none. |
| `requires` | The plugins it needs, by name ([A plugin that requires another](#a-plugin-that-requires-another)); without it, none. |
| `recommends` | The plugins its window code uses while they are in use, by name ([A plugin that requires another](#a-plugin-that-requires-another)); without it, none; it needs `window`. |
| `links` | The kinds of link it declares or adds links to, and the script that prints their links (below); a plugin needs `links`, `panels`, `views` or `window`. |
| `needsYou` | Its types of reasons a session needs you for, each the path of a file inside the plugin's folder that does not climb out of it with `..` ([Needs-you types](#needs-you-types)); without it, none. |
| `panels` | Its panel types, each the path of a folder inside the plugin's folder holding a `panel.json` ([Panel types of your own](panel-types.md)), `.` for the plugin's own folder; the layout names one `<vendor>/<name>/<folder>`, such as `acme/todo/todo`, so no two may end in a folder of one name; without it, none. |
| `views` | Its views of the session list, each the path of a file inside the plugin's folder that does not climb out of it with `..` ([Views](#views)); without it, none. |
| `options` | Settings of its own, which `plugins` in `settings.json` gives and its script gets as variables ([Options](#options)); without it, none. |
| `window` | Its window code, a module the window loads (below); without it, none. |
| `opens` | What its window code opens when it is pressed anywhere (below); it needs `window`; without it, nothing. |
| `main` | Its main-side code, which its window code calls (below); it needs `window`; without it, none. |
| `sessionFields` | Its fields of the query over what its window code keeps beside each session, each a session field ([A session field](#a-session-field)); it needs `window`; without it, none. |
| `sorts` | Its orders of sessions over its session fields, each a sort ([A sort](#a-sort)); without it, none. |
| `marks` | The ids of the marks its window code draws on a session ([Marks on a session](#marks-on-a-session)), each lowercase letters, digits, hyphens and underscores, named `<vendor>/<name>/<id>` in a section's `hides`; it needs `window`; without it, none. |
| `holds` | Where in its part beside each session its hold on the session's needs-you reasons is, a JSON Pointer such as `"/holds"` ([Needs-you types](#needs-you-types)); it needs `window`; without it, none. |
| `groupings` | Its groupings of sessions, a level of headings between a project and its sessions, each a grouping ([A grouping](#a-grouping)); it needs `window` that says `start`; without it, none. |
| `nestings` | Its nestings of sessions, sessions drawn under a head, each a nesting ([A nesting](#a-nesting)); it needs `window`; without it, none. |
| `tokens` | Its own tokens, which its stylesheets draw with beside [the app's](#the-apps-tokens), by their names, lowercase letters and digits in words joined by single dashes, each a CSS value whose `var(…)` names the app's tokens or its own but not itself, such as `{ "note": "var(--accent)" }`; set on the window's root as `--<vendor>--<plugin>--<name>`, `--acme--notepad--note`, while its window code is loaded, as they were when it loaded; it needs `window`, and a plugin whose name holds a double dash cannot have any; without it, none. |

### `links`

| Field | Meaning |
|---|---|
| `kinds` | The kinds it declares, each a kind (below). |
| `adds` | The kinds a plugin it requires declares, by their full names, whose links its script prints too. |
| `records` | What the script is handed of each session's transcript (below); without it, the script is handed every session with no records, every run. |
| `run` | The script, a path relative to the plugin's folder that does not climb out of it with `..`; a plugin with `adds`, `records`, an `interval` or a `focus` needs one, and one that only declares kinds, whose links other plugins print, has none. |
| `interval` | How often it runs again on its own, as `5m` or `1h`, from `1m` to `24h`; without one, it runs only at the other moments [What the app does with it](#what-the-app-does-with-it) lists. |
| `focus` | How long after its last good run an app window gaining focus runs it again, as `1m` or `1h`, from `1m` to `24h`, for a plugin that asks an outside service what it knows; without one, focus runs nothing. |

`links` needs `kinds` or `adds`, or both.

### `window`

| Field | Meaning |
|---|---|
| `entry` | Required: the module the window loads, a `.js` or `.mjs` file inside the plugin's folder, exporting `activate(app)`. |
| `styles` | Its stylesheets, each a `.css` file inside the plugin's folder, loaded with it; without it, none. |
| `api` | Required: the window API it is written against, a whole number such as `1` or text such as `"1.0"`, a major and a minor; a change that would break code written against a major comes as another major, while each one that only adds raises the minor, and this build has 1.0, so it reads major 1 with a minor up to 0 and refuses a later one, which needs a later version of the app ([Versions](#versions)). |
| `start` | `true` to load it as the window starts, and whenever the plugin comes into use, for code nothing else would load, such as one that only adds items to a session's menu ([Actions on a session](#actions-on-a-session)); the launch puts the open tabs back once each such plugin has loaded, or after 3 seconds for one still starting, which the log names; `false` without it, when it loads as it is first needed. |

### `opens`

| Field | Meaning |
|---|---|
| `file` | The files it opens, each a pattern of a file's name, `*` standing for any characters, such as `*.txt`; without it, none. |
| `page` | `true` to open a link's page; `false` without it. |

`opens` needs `file` or `page`.

### `main`

| Field | Meaning |
|---|---|
| `entry` | Required: the module the app runs on its own Node, in a worker thread of the plugin's own, a `.js` or `.mjs` file inside the plugin's folder, exporting `activate(host)`. |

### A session field

A value of the query's `is:` or `has:` that a plugin declares over its part beside each session ([Data per session](#data-per-session)), read by a pointer into the part, so it holds from the window's first draw, before the plugin's code has loaded and while its code is left out ([decided 2026-12-18](decisions/0378-a-plugin-declares-session-fields-over-its-data.md)).
The manifest declares it by its own `id`, and a query names it by the plugin's full name and that id, `has:acme/jotter/jot`; a bare `has:jot` is a problem saying the full name.

| Field | Meaning |
|---|---|
| `id` | Required: its own id, lowercase letters, digits, hyphens and underscores, one no other session field of the plugin has. |
| `kind` | Required: `has` for a value of `has:`, `is` for a value of `is:`, or `moment` for a field of its own, named by its full name, which reads a moment as `active:` does, such as `acme/later/due:<tomorrow`, where the part holds milliseconds since the epoch or a date and time ISO 8601 writes. |
| `words` | Required: what it asks, in the query's help. |
| `from` | Where in the part it reads, a [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) such as `/text`; without it, `""`, the whole part. It holds where what it names is there and is not `null`, `false` or `""`. |
| `search` | `true` for free words to search the text there, or each text of a list there; `false` without it. |
| `pill` | A pill under Marks that writes its term, after the app's own, the plugins' by full name (a pill as [A pill](#a-pill) gives it), for an `is` or `has` field; without it, none. |
| `icon` | Its pill's icon, by name from the app's set; `list` without one or in place of one this version does not have, which is noted. |

```json
{ "sessionFields": [{ "id": "jot", "kind": "has", "words": "a jot", "from": "/text", "search": true }] }
```

A session whose part is `{ "text": "waiting on review" }` holds `has:acme/jotter/jot`, and the free word `review` finds it; while its plugin is not in use, its part is not read.

### A grouping

A level of headings between a project and its sessions that a plugin declares in `groupings`, over its own data ([Data per session](#data-per-session)), which the session list and the tab bar draw while the setting `grouping` names it by the plugin's full name and the grouping's own id, such as `"grouping": "acme/shelves/shelf"` ([decided 2026-12-22](decisions/0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md)).
Its groups are a list in the plugin's own data, each `{ "id", "name", "project" }` with the folder of the project it is in, in the order they are drawn, an empty one too; a session's group is the id its part names.
It is read from the window's first draw, before the plugin's code loads; an entry that is not such a group, the second of an id, and a session naming no group of the list are left out.
A child is drawn in its parent's group whatever its own part says, so a piece of work stays under one heading.

| Field | Meaning |
|---|---|
| `id` | Required: its own id, lowercase letters, digits, hyphens and underscores, one no other grouping of the plugin has. |
| `words` | Required: what it groups by. |
| `of` | Required: where in a session's part its group's id is, a JSON Pointer such as `"/shelf"`. |
| `groups` | Required: where in the plugin's own data the list of its groups is, a JSON Pointer such as `"/shelves"`. |

```json
{ "groupings": [{ "id": "shelf", "words": "a shelf", "of": "/shelf", "groups": "/shelves" }] }
```

Every item that makes, moves or files a group is the grouping's plugin's, on a session's menu, the bar of selecting several and a project's or a group's heading ([Items on a heading](#items-on-a-heading)), as the groups plugin the app ships, `claude-ui/groups`, offers Move to group, New group…, Rename…, Delete group and the moves; a child is drawn in its parent's group, so a plugin's own Move to group may say a session with `nestedUnder` moves with its parent.
A session started in a group, from its heading's + or New session in group, a New worktree session… there, or a list panel's Start a session with a group picked, is told to the grouping's plugin through `app.structure.onStartedInGroup` before its tab is made, for the plugin to file it, and what its listener keeps for the session at once is there at its first draw; so a grouping's window code loads as the window starts, and its `window` says `start`; each grouping in use gives a field of the query by its full name, a text matched against the name of the group it puts a session in, a child's its parent's, which free words search too, such as `claude-ui/groups/group:reviews`.
A grouping no plugin in use declares draws no groups; without the setting, the list draws `claude-ui/groups/group`, your own groups.

### A nesting

Sessions drawn under a head, one level deep, that a plugin declares in `nestings` over its parts ([Data per session](#data-per-session)), which the session list draws in a view that nests (`nest`, [Views](#views)) while the setting `nesting` names it by the plugin's full name and the nesting's own id, such as `"nesting": "acme/threads/thread"` ([decided 2026-12-22](decisions/0402-a-plugin-declares-a-nesting-the-list-draws.md)).
A head is a session whose part says `true` where `head` points; a session under it names the head's id where `under` points.
It is read from the window's first draw, before the plugin's code loads; a session naming no head, or a head naming another, is not nested.
In a view by project that nests, in each group and among the sessions in none, every head drawn comes first, its sessions right under it, indented, and its hub, the app's own, counts every session under it, names it by `headName` and folds them on a press; a session under a head is drawn in the head's group, in the list and the tab bar, whatever its own group says, and `app.sessions.byId` gives the head as its `nestedUnder`.

| Field | Meaning |
|---|---|
| `id` | Required: its own id, lowercase letters, digits, hyphens and underscores, one no other nesting of the plugin has. |
| `words` | Required: what it nests by, as the view card says it. |
| `head` | Required: where in a session's part it says it is a head, a JSON Pointer such as `"/parent"`. |
| `under` | Required: where in a session's part its head's id is, a JSON Pointer such as `"/of"`. |
| `headName` | Required: the word for a head, as its hub's tooltip names it: "Thread of 3 sessions". |

```json
{ "nestings": [{ "id": "thread", "words": "a thread", "head": "/head", "under": "/in", "headName": "Thread" }] }
```

Every item that makes a head or puts a session under one is the nesting's plugin's, offered while `app.structure.nesting()` names its nesting.
A nesting no plugin in use declares nests nothing; without the setting, the list nests by `claude-ui/parents/work`, your pieces of work.

### A finish widened

A plugin's window code widens a finish a press asks for with `app.sessions.widenFinish(rule)`, and every unfinish with `app.sessions.widenUnfinish(rule)` ([decided 2026-12-22](decisions/0403-a-plugin-widens-a-finish-and-an-unfinish.md)).
Before a finish of `ids`, from a session's menu, a tab, a close's toast or the bar of selecting several, the app asks every rule once, `rule(ids, { ticked })`, `ticked` where `ids` are the rows the bar acts on; a rule answers `{ more, ask }`, more sessions the finish takes and, where it should ask first, `{ title, lines }`, or null.
The app leaves out what is finished already, asks one question where any rule asks, one rule's title, or how many sessions it finishes for several, with every rule's lines and how many of them have a tab that closes, and, where that takes sessions beyond those pressed, finishes it all as one act, with one toast and one Undo; called off, it finishes nothing.
`onFinish`'s listener is given that act, every session the finish was asked to take, one later left out or called off included, beside the sessions each write finished, since a session whose claude was asked to leave is written at its exit, after the rest.
Before every unfinish, a finished row's Unfinished, the bar's, a finish's Undo, a reopen and a resume in claude, the app asks every rule, `rule(ids)`, for the sessions it brings back, and makes those that are finished unfinished with them, in one write.
A rule that throws, or answers another shape, is named with the plugin, as a throw is, and the finish or the unfinish goes on without it.

### A sort

An order of sessions a plugin declares in `sorts`, over its own session fields, which a view's section names by the plugin's full name and the sort's own id in its `sort`, such as `"sort": "acme/later/due"` ([decided 2026-12-22](decisions/0392-a-plugin-declares-a-sort-and-a-moment-field.md)).
It puts the sessions its `within` field holds of first, then the rest; within each, by its `by` moment, the soonest first and those without one after, ties by the newest reason they need you for, then the id.
While its plugin is not in use, a section naming it sorts by when each session was last worked on, and says so under its heading; so does a view without sections that is not grouped by project, on the session list's note line.

| Field | Meaning |
|---|---|
| `id` | Required: its own id, lowercase letters, digits, hyphens and underscores, one no other sort of the plugin has. |
| `words` | Required: what it orders by, in a view's card. |
| `by` | Required: the id of one of the plugin's session fields of kind `moment`. |
| `within` | The id of one of its session fields of kind `is` or `has`, whose sessions come first; without it, every session is ordered by its moment. |

```json
{ "sorts": [{ "id": "due", "words": "Soonest first", "by": "due", "within": "later" }] }
```

### The app’s tokens

A plugin's stylesheet draws in the app's look through the custom properties the app declares, so a look of the app's reaches what a plugin draws too; a test holds this list to the app's stylesheets.
The colours are `--bg`, `--surface`, `--surface-hover`, `--terminal-bg`, `--text`, `--muted`, `--accent`, `--border`, `--active`, `--group-rail`, `--waiting`, `--ready`, `--failed`, `--danger` and `--terminal-fg`.
`--dimmed` is the opacity of something dimmed, and `--shadow-raised` the shadow of something floating.
The radii are `--radius-control`, `--radius-surface` and `--radius-pill`, beside `--control-height`.
The type is `--text-heading`, `--text-title`, `--text-body`, `--text-meta`, `--text-small`, `--text-badge`, `--font-mono` and `--text-mono`.
The colours of code by its kind are `--syntax-token-changed`, `--syntax-token-comment`, `--syntax-token-constant`, `--syntax-token-deleted`, `--syntax-token-function`, `--syntax-token-inserted`, `--syntax-token-keyword`, `--syntax-token-link`, `--syntax-token-parameter`, `--syntax-token-punctuation`, `--syntax-token-string` and `--syntax-token-string-expression`.

### A kind

What the window draws a kind of link by, and what `has:` says of it.
The manifest declares it by its own `id`, and everything else names it by the plugin's full name and that id, `<vendor>/<name>/<id>`, such as `acme/tickets/ticket`: `has:`, its fields, a section's `hides`, another plugin's `adds`, a needs-you type's `of`, `sessionActions` in the settings, and what a script prints and is handed ([decided 2026-12-18](decisions/0375-kinds-and-their-fields-are-named-by-their-plugins-full-name.md)); where this document writes `<id>` for what names a kind, it means that full name.
A plugin's kinds each have an id of their own; another plugin's kind may have the same, since its full name differs.
A bare name, written as before names were full, is not read: a query naming one has a problem saying the full name.

| Field | Meaning |
|---|---|
| `id` | Required: the kind's own id; lowercase letters, digits, hyphens and underscores, starting with a letter or digit. Its mark's class is its full name with each `/` as `--`, then `-badge`, such as `acme--tickets--ticket-badge`. |
| `icon` | Its mark's icon, by name from the app's set (see [the layout file](guide/layout.md#the-layout-file)); `list` without one or in place of one this version does not have, which is noted. |
| `one` | Required: what one link is called in its mark's tooltip, such as `todo item`. |
| `many` | Required: what several are called there, such as `todo items`. |
| `how` | Required: how they relate to the session, after the count in the tooltip, such as `in ~/.claude/TODO.md`. |
| `menu` | Required: the item in a session's options that lists them, such as `Todo items`. |
| `has` | What `has:<id>` means, in the query's help; without it, `has:` does not name the kind. |
| `pill` | A pill under Links that writes `has:<id>` (below), so a kind with one needs `has`; without it, none. |
| `inTooltip` | `true` to list the session's links of the kind in its row's tooltip; `false` without it. |
| `settles` | Where Ready to finish asks every link of the kind to be settled, in the help's words; without it, a link of the kind neither makes a session ready to finish nor holds one back. |
| `words` | `true` for free words to search its links' labels and names (below); `false` without it. |
| `roles` | The roles a session can have on one of its links, each a role (below); any at all gives the kind a field of its id, `<id>:`, which takes a role, a link's key or one of its names. |
| `fields` | Its fields over what is known of each link (below), each `<id>.<name>:` in the query. |
| `standing` | What colours a link of it, its mark and its dot, strongest first, each a rule (below); without it, its mark is the count alone. |
| `waitsOn` | Who a link waits on, by the session's role on it, such as `{ "own": "the reviewers" }`, said where the strongest rule holding of it is someone else's to act on. |
| `page` | What a page a link of it opens (`opens.page`) may load from beyond its own folder: `scripts`, `styles` and `fonts`, each a list of https origins or paths under one, such as `{ "scripts": ["https://unpkg.com"] }`; an entry that is not one is left out and noted; without it, a page loads from its own folder alone. |

### A role

| Field | Meaning |
|---|---|
| `value` | Required: the role as a query writes it, such as `own`; lowercase letters, digits, hyphens and underscores. |
| `words` | Required: what it means, in the query's help. |

### A field

| Field | Meaning |
|---|---|
| `name` | Required: what follows the kind's full name in the query, such as `state` for `acme/tickets/ticket.state:`; lowercase letters, digits, hyphens and underscores. |
| `words` | Required: what the field asks, in the query's help. |
| `values` | Required: one value or more (below). |

A session holds `<id>.<name>:<value>` when one of its links of the kind is known to hold that value (`facts`, below).

### A value

| Field | Meaning |
|---|---|
| `value` | Required: the value as a query writes it; lowercase letters, digits, hyphens and underscores. |
| `words` | Required: what it means, in the query's help. |
| `tokens` | `true` where a link holding it may say what tells one time it holds from the next, such as the reviews asking for changes; `false` without it. |

### A rule

| Field | Meaning |
|---|---|
| `when` | Required: a query over the kind's own fields, read of one link alone, such as `acme/tickets/ticket.state:blocked -acme/tickets/ticket.state:done`. |
| `words` | Required: what a list says of a link in this state. |
| `counted` | How the mark's tooltip counts links in it, after their number, such as `with failing checks`; without it, they are not counted. |
| `tone` | Required: `danger`, `attention`, `positive`, `again`, `normal` or `muted`. |
| `type` | The needs-you type that makes the state yours to act on, by the roles it lists, named by its full name, such as `acme/tickets/ticket.blocked`; without it, no one's. |

A rule holds of a link where its query does and every value it names can be told (`untold`).
The first rule holding that is yours, by its type's roles and the session's role on the link, inks the link in its tone, and for `again` in that type's look; with none yours, the link takes the words of the first rule holding at all, in `normal`, or `muted` where that rule is, and who it waits on where that rule has a type.
A mark takes the strongest of its links' inks, in the order above, and its tooltip counts the links that set it.
While its plugin cannot tell (`problem`), a mark says so, and a section reading the kind's fields says why it cannot answer.

### A pill

| Field | Meaning |
|---|---|
| `words` | Required: what the pill says. |
| `tooltip` | Required: what pointing at it says. |

### A record filter

One entry of `records`: a Claude Code record by its type, or a call of a tool.

| Field | Meaning |
|---|---|
| `record` | A record's `type`, such as `custom-title`; the record is handed whole. |
| `tool` | A tool's name, such as `Artifact`: each call claude made of it is handed, with its input. |
| `contains` | With `record`: only a record holding this text anywhere in it as JSON writes it, such as `<command-args>`, which a prompt running a command with arguments holds, and so does a tool result that quotes one; with `tool`: only a call whose input holds it. |
| `results` | With `tool`: `true` to hand each call's result with it. |

Give `record` or `tool`, not both.
A transcript line is read for a filter only when its raw text could match, so a filter costs the listing little; a record type on many lines, such as `user`, which every tool result is too, costs little only with a `contains`.

## What the script is given

Every script a plugin runs, its links' and its panels', is a `.js` or `.mjs` file, which runs on the app's own Node, so no Node need be installed and every machine runs one version; a links `run` naming any other is a mistake in `plugin.json`, and a panel's a mistake in its `panel.json`.
It gets the app's environment, not your login shell's, so what a shell's startup files or a folder's tools set, such as a token, the script reads or asks for itself; one in another language, or on a Node of your own, is started from such a file with `child_process`.
The links script runs in the plugin's data folder (below), with an empty stdin, `NO_COLOR=1`, `TERM=dumb` and `ELECTRON_RUN_AS_NODE=1` set, the last of which an Electron program it starts inherits, and these variables:

### Variables

| Variable | Value |
|---|---|
| `CLAUDE_UI_RECORDS` | a file of the run's own holding the sessions it is handed and their records (below), removed when the run ends |
| `CLAUDE_UI_PLUGIN_DATA` | a folder of the plugin's own, `plugin-data/<vendor>/<name>/` beside the app's data, for whatever it keeps between runs: the app makes it and never writes into it |
| `CLAUDE_UI_CONTROL` | a file of the run's own, to say when it runs next (below) |
| `CLAUDE_UI_CONFIG_ROOT` | the config folder |
| `CLAUDE_UI_OPTION_<NAME>` | each option it declares that the settings give or that has a default, by its name in capitals, as a panel type's script gets its options ([Options](#options)) |

### The records

`CLAUDE_UI_RECORDS` holds one JSON object:

| Field | Meaning |
|---|---|
| `format` | `1`. |
| `full` | `true` when it holds every session the app lists: on the plugin's first run, after the plugin changed, and every run of a plugin with no `records`; `false` when it holds only the sessions whose records changed since the plugin's last good run. |
| `sessions` | Each session it holds, by its id: the records the filters asked for, in transcript order. |
| `held` | Of the sessions it holds, those a panel's row held to a link of the plugin's kinds, its own and those it adds to, by id: each a list of `{ "kind", "url" }`, its kind by its full name ([A `session`](panel-types.md#a-session)), which the plugin prints among the session's links; a session whose held links changed is handed again, as one whose records changed. |

A record is `{ "kind": "record", "record": { … } }`, the transcript's record as it is, or a call:

| Field | Meaning |
|---|---|
| `kind` | `tool`. |
| `tool` | The tool's name. |
| `id` | The call's id. |
| `at` | When claude made the call, as the record's time says (ISO); `""` where it says nothing. |
| `input` | The call's input, as claude gave it. |
| `result` | Only where the filter asks for results: `{ "error", "value", "at" }`, whether the result was an error, the answering record's `toolUseResult` and its time; `null` where there is none to go by, as before it comes, or where the record answering it holds several results, since its one `toolUseResult` cannot say which it describes. |

### Saying when it runs next

`CLAUDE_UI_CONTROL` names a file of the run's own, which the script may write `name=value` lines to, as a panel type's script may.

| Name | Meaning |
|---|---|
| `next` | When it runs again on its own, for that one run in place of the `interval`: a duration from `1m` to `24h`, one outside them raised or lowered to the nearer and noted; or `off`, for no run on its own until something else runs it. |

## What the script prints

One JSON object on stdout, and nothing else:

| Field | Meaning |
|---|---|
| `format` | Required: `1`. |
| `sessions` | Required: each session it names, by its id: the session's links of the plugin's kinds, in the order its list shows them. |
| `known` | What is known of its links, by kind, its full name, and then by key (below), whichever sessions link them; a key given `null` is forgotten. |
| `problem` | Why what it knows of its links cannot be told now, such as a service it could not ask; `null` or left out for nothing. |

A session it names has its links replaced by what it printed, an empty list taking them all away; a session it does not name keeps its links, unless it was handed every session (`full`), when every session it does not name loses them.
A session the app does not list is left out, and the log counts them.

What it knows of a key replaces what was known of it, and a key it does not name keeps what was known, unless it was handed every session, when only what it printed is known; what is known of a key no session links any more is dropped.
While `problem` is set, nothing is known of any of its links, so no field holds and no state shows, though each keeps the label it was last known by, and the `names` the run prints for it under `known` still find it; its next run without one tells again.

### What is known of a link

Every field may be left out, and each one given takes the place of what the session's link says of it, in every session linking it.

| Field | Meaning |
|---|---|
| `label` | How a list names it. |
| `details` | The lines a list shows under its label, each a line (below). |
| `role` | The session's role on it: for a kind with `roles`, one of them, or `null` for not known. |
| `settled` | Whether it is done with, for a kind with `settles`; `null` for not known. |
| `names` | Other texts `<id>:` and free words find it by, such as a number. |
| `facts` | Per field of its kind, the values it holds now: each a value, or a value with its tokens (below). |
| `untold` | Per field of its kind, the values it cannot tell whether it holds now; a query naming one does not mark a session as needing you while it cannot be told. |

### A line under a link

A text, or an object:

| Field | Meaning |
|---|---|
| `text` | A text the app writes a moment after, in your language, such as `open since`; with `at`. |
| `at` | The moment, an ISO time; with `text`, or with `standing`, after the standing's words. |
| `standing` | `true`: where the app writes what the kind's standing says of the link, and on a line of its own who it waits on; without `text`, and nothing while nothing is known of it. |

### A value with tokens

| Field | Meaning |
|---|---|
| `value` | A value of the field that takes tokens. |
| `tokens` | Texts that tell one time it holds from the next, such as the ids of the reviews asking for changes, so a new one marks again while the value still holds; `null` where they cannot be said now. |

### A link

| Field | Meaning |
|---|---|
| `kind` | The kind's full name; needed only where the plugin adds several kinds. |
| `key` | Required: what tells two links of a kind apart, in one session and across sessions; one session's links of a kind each have their own. |
| `label` | Required: how a list names it. |
| `details` | Texts a list shows under its label, and, for a kind with `inTooltip`, its row's tooltip after it. |
| `muted` | `true` to show it quieter in a list. |
| `opens` | Required: where a press on it goes (below). |
| `role` | The session's role on it, which `<id>:` finds it by for a kind with `roles`; not drawn yet. |
| `settled` | Whether it is done with, for a kind with `settles`; `null` for not known. |

### Where it opens

| Field | Meaning |
|---|---|
| `url` | A page, opened in the browser; give `url` or `file`, not both. |
| `page` | With `url`: the page opens in the Editor instead, shown from a file on disk (below), with the browser at its item's end; it loads from its own folder and the hosts its kind declares (`page`). |
| `file` | A file, by its absolute path, opened in the Editor. |
| `line` | With `file`: the line it opens at. |

A link whose `file`, or whose `page.source`, is gone when the session list is read shows quieter.

### `page`

| Field | Meaning |
|---|---|
| `source` | Required: the file the Editor shows the page from, by its absolute path. |
| `at` | Required: when the link was given (ISO), or `""`; a file changed after it says the page may differ from the one at its address. |
| `title` | Required: the page's title, which names its Editor tab. |
| `seq` | Its version number, shown after the title; `null` for none. |

## What the app does with it

The app reads `plugins/` as it starts, and again whenever something in it, in a plugin's own folder, in a folder of a panel type, a needs-you type or a view file a plugin in use lists, or `settings.json`, changes; a change elsewhere deeper in a plugin's folder is read the next time they are.
A plugin's script runs once the session list has been read for the first time; again when the records it asks for change, on its `interval`, when its last run said (`next`), and when an app window gains focus once its `focus` has passed since its last good run; and from the start whenever the plugin itself changed, its `plugin.json` or its script.
At most two plugin scripts run at once, and one still going after 60 seconds is stopped.

A run that fails keeps the plugin's last links, and the log says why: one that exits other than 0, one stopped, one writing 1 MB or more on stdout and stderr together, and one printing anything that breaks a rule above, which refuses its whole output.
What a script writes on stderr goes to the app's log once the run ended, each line named with the plugin and cut at 4,000 characters, `warn` where the run failed and `info` otherwise; of more than 50 lines that are not blank the last 50 are kept, and the log says how many came before them.
Log nothing of the records your script was handed: they are the person's own words, and the log is a file they may send along with a report.
The app keeps each plugin's last good links in `plugin-links/` beside its own data, so they show as the app starts, before the first run ends.

## A plugin that requires another

A plugin can build on another: one declares a kind and what is shared by every source of its links, its roles and fields, and others require it and print links of that kind from a source each.

```json
{
  "format": 1,
  "version": "1.0.0",
  "title": "Tracker",
  "requires": ["acme/tickets"],
  "links": { "adds": ["acme/tickets/ticket"], "run": "links.mjs", "interval": "5m" }
}
```

Requiring a plugin lets a plugin add links to its kinds, which `adds` names, and nothing else.
A plugin is in use only while every plugin it requires is: one requiring a plugin that is switched off, that no plugin is named, or that is left out itself, is left out too, no run and no links shown, and Settings › Plugins and the log say why; its stored links are kept, so they show again once it is in use.
Plugins that require each other in a loop are all left out.
A required plugin is read before the plugins requiring it, whatever their folders' names.
Each plugin tells of its own links: what is known of a key (`known`) is kept from the first plugin to tell of it, and a second telling of the same key of the same kind has that part left out, which the log notes.

A plugin with window code can also recommend another, in `recommends`, to use what it offers while it is in use, and do without it otherwise ([decided 2026-12-22](decisions/0390-a-plugin-hears-a-prompt-and-a-finish-and-recommends-another.md)): `app.recommended(name)` answers what that plugin's `activate` answered while its code is loaded, and null otherwise, so a plugin asks each time it needs it.
A plugin recommended is not loaded first and does not keep the other from working; a plugin cannot both require and recommend one.

## Needs-you types

A plugin's types of reasons a session needs you for are JSONC files, one each, that its `needsYou` lists by path, which mark a session when one of its links of the plugin's kinds starts to match the type's query.
The same list may name categories of its own, headings its types and other plugins' file under ([A needs-you category](#a-needs-you-category)).
A file it does not list is not read, and a listed file that is not there or does not parse is left out, which the log says.

```json
{ "format": 1, "version": "1.0.0", "title": "Tickets", "needsYou": ["needs-you/ticket.blocked.jsonc"],
  "links": { "kinds": [{ "id": "ticket", "one": "ticket", "many": "tickets", "how": "named in the session", "menu": "Tickets", "roles": [{ "value": "owner", "words": "is yours" }], "fields": [{ "name": "state", "words": "what state it is in", "values": [{ "value": "blocked", "words": "is blocked" }] }] }] } }
```

```jsonc
// plugins/acme/tickets/needs-you/ticket.blocked.jsonc
{
  "kind": "type",
  "id": "ticket.blocked",
  "label": "Your ticket is blocked",
  "category": "back-to-work",
  "of": "acme/tickets/ticket",
  "when": "acme/tickets/ticket.state:blocked",
  "roles": ["owner"],
  "says": "is blocked"
}
```

A session linking ticket T-12, which is yours, is marked when T-12 becomes blocked, and its line says "ticket T-12 — is blocked": the kind's `one`, the link's label, and `says`.
The file declares the type by its own id, and everything else names it by the plugin's full name and that id, here `acme/tickets/ticket.blocked`: `needsYou` in `settings.json`, `needs:` in a query, a standing rule's `type`, and a session's stored reason ([decided 2026-12-18](decisions/0376-needs-you-types-and-categories-are-named-by-their-plugins-full-name.md)); a category the same, here `acme/tickets/to-review`.

### A needs-you type

| Field | Meaning |
|---|---|
| `kind` | Required: `"type"`. |
| `id` | Required: the type's own id, without a `/`; `needsYou` in `settings.json` changes the type by its full name; one another of the plugin's types has is taken, and the type is left out. |
| `label` | Required: what Settings calls the type. |
| `category` | Required: a category in use: the app's by its id, such as `back-to-work`, or a plugin's by its full name, such as `acme/tickets/to-review`. |
| `enabled` | `false` ships the type switched off. |
| `of` | One of the plugin's own kinds; required, but for a type a plugin with window code marks itself ([A plugin's own reasons](#a-plugins-own-reasons)), which leaves it out and every field below with it. |
| `when` | Required: the query a link of that kind starts to match when the type marks, read of that one link alone. |
| `from` | A query the link must have matched the last time it was seen. |
| `roles` | The roles of the link it marks for, among those its kind declares where it declares any; without it, any. |
| `settles` | `"stops-matching"`, the default, settles the reason once `when` no longer holds of its link; `"stays"` leaves it until you act or the type is switched off. |
| `says` | What a session's line says after the link; without it, the type's label. |

A type with a mistake is left out, the plugin's other types kept, and the log says why; a query that does not read is a mistake too, and so is a field this version does not read, which `plugin.json` ignores.
Its plugin's links mark only once the plugin says what it knows of them (`known`); when they are first known, what already matches a type without `from` marks the sessions with a tab or a plugin's hold on their reasons, such as a set-aside mark's, once.
While the plugin says it cannot tell (`problem`), its links are not looked at and what its types saw of them is kept, so a change made meanwhile marks once it can tell again.
Several types starting on one link in one run lead in the order the kind's standing names them (`type` in a rule), then by id, and a session's line names them in that order.

### A plugin's own reasons

A plugin with window code may declare a type without `of`, which no link marks: its code marks it with `app.needsYou.mark(ids, type, at)`, by the type's own id, and takes it off with `settle(ids, type)`, which answers what it took off for `restore` to put back ([decided 2026-12-22](decisions/0391-a-plugin-marks-needs-you-itself-and-holds-it-back.md)).
A session's line says the type's label; a finished session is never marked, nor any while the type is switched off, and a reason it settles goes to the session's history as settled by the plugin, by its full name.

A plugin may also hold a session's reasons back, as setting a session aside does: its manifest's `holds` points into its part beside each session, where a moment (milliseconds since the epoch) holds back every reason marked at or before it and `true` holds back every one.
A session whose every reason is held back reads as read on its dot and every count, and gives way to what claude reports, while a reason newer than a moment shows on its dot and counts as any other.
A session held at all, whatever its reasons, sorts after the others where what asks for you comes first, and a plugin's first look still marks it, as one waiting for news.
Since the hold is read from the part, it holds from the window's first draw, before the plugin's code has loaded; while the plugin is not in use, it holds nothing.

### A needs-you category

A category is a heading of reasons, placed by its `order` among the app's, the order in which Settings lists them and the strength order's `needs-you` ranks them; `needsYou`, `looks` and `strength` in `settings.json` name it by its full name, `acme/tickets/to-review` for the one below.

```jsonc
// plugins/acme/tickets/needs-you/to-review.jsonc
{ "kind": "category", "id": "to-review", "label": "To review", "order": 35 }
```

| Field | Meaning |
|---|---|
| `kind` | Required: `"category"`. |
| `id` | Required: its own id, without a `/`, which its full name, what types file under and settings name it by, ends in; one another of the plugin's categories has is taken, and the category is left out. |
| `label` | Required: what Settings calls it. |
| `order` | Required: its place among the categories, lower first; the app's run from 10 to 60. |
| `enabled` | `false` ships it switched off. |

Every plugin's categories are placed before any plugin's types, so a type may file under a category of another plugin in use; while that plugin is not, the type is left out, which the log says.
A category goes with its plugin, and a look or a place in the strength order given it waits, unused, until the plugin is back.
The type goes with its plugin; a session's reason of it is kept meanwhile, named by the type's full name, and reads in full again once the plugin is back.

## Views

A plugin's views of the session list are JSONC files, one view each, that its `views` lists by path, written as the app's are ([Sessions](guide/sessions.md#finishing-and-setting-aside)).
A view is named after its plugin and the file's own `id`, `<vendor>/<name>/<id>`, wherever the file sits in the plugin's folder, so `views/due.jsonc` holding `"id": "due"` in `acme/todo` is `acme/todo/due`, which the sessions panel's `views` and a `session-view` panel's `show` name it by; its own `id` is lowercase letters, digits, hyphens and underscores, starting with a letter or digit.
Its query may read any field in use, its own kinds' and other plugins'.

```jsonc
// plugins/acme/todo/views/due.jsonc
{ "id": "due", "name": "Due", "query": "has:acme/todo/todo", "groupBy": "none", "sort": "activity" }
```

Where the sessions panel's `views` names none of the views it offers, the session list offers a plugin's views in the order its `views` lists them, after the app's and those in the config folder's `views/`, the plugins by name, and the plugins the app ships before the app's own ([decided 2026-12-09](decisions/0346-a-plugins-views-come-in-its-manifests-order.md)); a file it lists that is not there, does not parse or has a mistake is left out, the plugin's other views kept, and Settings, the view menu and the log name it by its path, such as `plugins/acme/todo/views/due.jsonc`.
A view goes with its plugin: while the plugin is not in use, a panel naming one of its views says why where the view would be.
`views` in `settings.json` changes a plugin's view by its full id, field by field, as it changes the app's, such as `{ "acme/todo/due": { "name": "Soon" } }`; an entry for a view of a plugin not in use is left out, and Settings names it ([decided 2026-12-09](decisions/0347-views-in-settings-changes-a-plugins-view.md)).

## Switching a plugin off

`plugins` in `settings.json` switches a plugin off by its name, the app's own included:

```json
{ "plugins": { "acme/tickets": { "enabled": false } } }
```

The plugin's switch in Settings › Plugins and `claude-ui plugin off acme/tickets` write the same, and switching it on again takes it out ([The `claude-ui` command](commands.md)).

Its kinds go, with their marks, pills and `has:` values, and its script stops being run: no new run starts, and what a run still going prints is not kept; this holds whether you edit the file or save from Settings.
A plugin requiring it goes with it ([A plugin that requires another](#a-plugin-that-requires-another)).
A query naming anything it adds, a kind, a field, a session field, a needs-you type or category, still reads, but that term holds of no session, so `has:acme/tickets/ticket` finds none and `-has:acme/tickets/ticket` finds every one, and the query says why: under the filter, under a view's section's heading, or for a view without sections on the session list's note line ([decided 2026-12-21](decisions/0379-a-name-of-a-plugin-not-in-force-holds-of-nothing.md)); so does a plugin left out, for one it requires that is not in use, say.
Switching it on again brings its links back as it last kept them, and the terms hold as written; its own views go with it ([Views](#views)).
Its needs-you types go too, so an entry in `needsYou` for one of them names a type there is not, which is a mistake like any other there: that entry is left out and Settings names it, until you remove it or switch the plugin on again.
A name no plugin has, to switch off or to give options to, is listed in Settings › Plugins and noted in the log.

## Options

A plugin declares settings of its own in `options`, each as a [panel type's option](panel-types.md#an-option) is declared, by `name` and `kind`, of the same kinds: `text`, `choice`, `list`, `on-off` and `number`, with a `default` where it has one, which an `on-off` always has, and the `words` Settings calls it by.

<!-- checked: plugin.json -->
```json
{ "format": 1, "version": "1.0.0", "title": "Tracker", "requires": ["acme/tickets"], "options": [{ "name": "ask", "kind": "on-off", "default": true, "words": "Ask the tracker about each ticket" }, { "name": "days", "kind": "number" }], "links": { "adds": ["acme/tickets/ticket"], "run": "links.mjs" } }
```

`plugins` in `settings.json` gives them by the plugin's name:

```json
{ "plugins": { "acme/tracker": { "options": { "ask": false, "days": 7 } } } }
```

Its script gets each option as `CLAUDE_UI_OPTION_<NAME>`, here `CLAUDE_UI_OPTION_ASK=false` and `CLAUDE_UI_OPTION_DAYS=7`; an option not given is handed at its default, and one without a default is not handed, the script deciding what that means.
Its window code reads them as values rather than texts, with `app.options` ([Window code](#window-code)), by the same rules.
Settings › Plugins draws, in the block of a plugin in use, each option of a kind it can draw: a switch for an `on-off`, a dropdown for a `choice`, and a field for a `text` and for a `list` of texts, written with a comma between its items, each showing its default until the settings give it ([decided 2026-12-22](decisions/0389-settings-draws-a-plugins-options-and-its-window-code-reads-them.md)).
A control put back at its default, or a field left empty, takes the option out of `settings.json`; the other kinds, and a `list` of objects, are set there by hand.
While `plugins` has a mistake in its shape, the controls cannot be changed, since a save would write the setting whole.
For a plugin in use, an option it does not declare, or a value its kind cannot be, is left out on its own, the others given, and the log names it; `options` that is not an object is a mistake in the shape of `plugins`, which then is not used at all, and Settings names it in its Plugins section.
A change to the options runs the plugin again, handed every session, as a change to its script does.

## Window code

A plugin's window code is the module its `window` names, plain JavaScript the window loads as it is, exporting `activate(app)`; it imports nothing of the app's, which hands it everything in `app`, `@ortho-code/claude-ui-plugin-kit/app` gives the types of what it is handed and nothing else, the panel contract and the shapes of what a list of a checkout's files reads among them, and `@ortho-code/claude-ui-plugin-kit/app/helpers` helpers a plugin the app ships bundles, which hold none of the app's state: `apiHolder`, which keeps the API `activate` was handed for the plugin's other modules, `callsTo` and `eventsFrom`, which type the calls to its main code and the events from it, and `createStore`, a store; `…/app/helpers/experimental` has those that may change in any version, the run gate a panel runs by among them; the app's own components and its state come in `app` alone, never bundled, so they are the app's own.
The window loads it when it is first needed: when a file or a page it opens is opened, when a panel of one of its panel types of kind `window` mounts ([Panel types of your own](panel-types.md)), a panel the layout places as the window starts among them, or when a plugin requiring it loads; and, where its `window` says `start`, as the window starts and whenever the plugin comes into use.
Its stylesheets load with it, and its `tokens` are set on the window's root while it is loaded.
Once loaded it stays as it was loaded: saving a file of it loads nothing, so press **Load again**, beside the plugin in Settings › Plugins or on its error line, once your files fit together ([decided 2026-12-28](decisions/0414-a-plugin-gets-new-code-on-a-fresh-start-alone.md)).
`claude-ui plugin reload acme/tracker`, typed in a claude session of the app's or run by claude itself, does the same and says whether it loaded ([The `claude-ui` command](commands.md)).
That takes every file afresh, the modules its entry imports and its main code among them, in every window with its code, clears its error line, and forgets what it threw before; switching the plugin off and on in the settings and restarting the app do the same.
While it is loaded, what its `plugin.json` says of `window`, `opens` and `tokens` stays as it was loaded too, while its links, panel types, views and fields follow the file as you save it; a mistake in the file that keeps the plugin from working takes its code out, and it starts afresh once that is right.
A module it imports with `import()` after you saved it, and main code that starts for the first time or again after a stop, are read as they are then.
It goes when the plugin is switched off; everything it registered through `app` is taken back as it goes, after its `deactivate()`, where it exports one.
What `activate` answers is what it offers the plugins requiring it, which they get from `app.required`.
In a window of its own, its code is started as in the main window, with the plugins it requires, and `app.windows.self` the window's id; there `drawer`, `panels` and `openers.openLink` throw, since that window has none of what they reach, `openers.open` opens what it is given in the main window, and `sessions` knows no session.
The code in a window of its own acts for its own plugin's windows alone.

| `app` | What it holds |
|---|---|
| `version` | The major of the window API it is handed, `1`. |
| `minor` | Its minor, `0` in this build: a plugin naming an older minor reads it to use what a later one added only where the build has it. |
| `plugin` | Its `name`. |
| `sessions` | The session on show and every session by its id, what happens to them, and opening, starting and stopping them ([The sessions](#the-sessions)). |
| `projects` | The projects: `order()`, every project's folder in the order you set; `shown()`, the project on show, null in All; `name(root)`, a project's name; `gone(root)`, why its folder is gone, as the app says it, null while it is there; `reveal(root)`, which brings its heading in the list into view; `select(root)`, which selects it as the project switcher does, null for All, and throws for one the app does not list; `watch(listener)`; `reveal` and `select` throw in a window of its own. |
| `terminalArea` | The sessions held in the terminal area, their tabs, and the strip above its pane, where a bar of the plugin's goes ([The sessions held in the terminal area](#the-sessions-held-in-the-terminal-area)). |
| `structure` | How the sessions are drawn together: `grouping()` and `nesting()`, the full names of the grouping the list and the tab bar draw ([A grouping](#a-grouping)) and of the nesting a view that nests draws by ([A nesting](#a-nesting)), null for none, as in a window of its own; `groupOf(id)`, the group a session is drawn in, its head's for a nested one, null for none; `groups(project)`, a project's groups in their order, each its `id` and `name`; `watch(listener)`; `revealGroup(project, group)`, which brings the session list into view and that group's heading in it, unfolded and flashed, or the project's rows in no group for null; and `onStartedInGroup(listener)`, which hears each session you start in a group of the plugin's own grouping, with the grouping's full name and the group's id, before its tab is made; the last two throw in a window of its own. |
| `transcriptReader` | `register(make)` gives the terminal area a view of the session on show of its own ([A transcript reader](#a-transcript-reader)), and answers what takes it off; it throws while another is registered, and in a window of its own. |
| `openers` | `open(thing)` opens a file, a page or a web address by whoever opens it, a file with how a list of a checkout's changed files compares it where it came from one (`diff`: the checkout's `root`, the `question` and the commit it was read `against`, and the `files` a step goes through); `openLink(link, folder)` opens a link pressed in what it draws as a link claude prints in its terminal opens, a relative path read from `folder`; `register(kind, opener)` opens the `file`s or `page`s its `opens` declares; `setShown(file)` says, as the opener of files, which file it shows for the tab on show, by its `path` and the `root` of the checkout it compares it within, null for none, and `shown()` and `watchShown(fn)` tell any plugin of it. |
| `drawer` | The drawer over the terminal area: `hold(el, entry)` keeps an element there, listed on the drawer's rail, and `show`, `hide`, `fullScreenButton()` and `bringIntoView()`. |
| `main` | `call(method, ...args)` calls its main code and answers what it answers, rejecting when that code stops; `on(event, fn)` hears what it sends; `onRestart(fn)` is told each time it started again after it stopped and its `activate` is done, having lost what it held, such as a watch, so the plugin can ask for it again. |
| `checkouts` | A checkout's changes, as git says them for a question (`since`, `unpushed` or `uncommitted`), read by the app once for every plugin and window following that checkout, whoever asked: `follow(root, question, heard)` hears every read of them, unless one says what the last it was told did about the same working tree, the working tree watched while anyone follows it, and answers what stops it; `read(dir, question)` reads them now, joining a read of the same under way, its checkout's followers hearing it first; `followedQuestion(root)` gives the question the first follower in this window, of any plugin, follows, such as a list showing it. A read is a `summary` of the changed files, or git's own words where it `failed`. A base kept for the project, as the Explorer's base picker keeps one, reads every followed checkout again. |
| `options` | Its own options, as `plugins` in the settings gives them ([Options](#options)): `get()` answers each option its manifest declares, else at its default, left out where it has neither, and `watch(listener)` hears each change of what `get` answers, answering what stops it; the window reads the settings before it activates any plugin as it starts, so `get` answers them in that `activate` already, while a plugin switched on or changed later may activate before the settings naming it arrive, which `watch` then hears; both throw in a window of its own, which holds no settings. |
| `needsYou` | Its own needs-you types, those without `of` ([A plugin's own reasons](#a-plugins-own-reasons)): `mark(ids, type, at, { ifNone })` marks sessions, with `ifNone` only those that need you for nothing yet, one that does losing its read mark all the same; `settle(ids, type)` takes its reasons off and answers what it took, which `restore(settled)` puts back; each throws in a window of its own. |
| `data` | Its own data that is no session's, one part the app keeps for it beside its parts and never reads ([Data per session](#data-per-session)): `get()` answers it at once as the window starts, undefined for none, while a plugin switched on later may activate before its data arrives, which `watch` then hears; `keep(data)` keeps it, null forgetting it, and `watch(listener)` hears each change of it, answering what stops it. |
| `sessionData` | Its own part beside each session, which the app keeps without reading it ([Data per session](#data-per-session)): `get(id)` answers session `id`'s part at once, `all()` every part it keeps, by session id, `keep(id, data)` keeps it, null forgetting it, and `watch(listener)` hears each change of its parts, answering what stops it. |
| `usage` | `decided(act, ids, by)` notes in the [usage record](architecture/logs.md#the-usage-record) that its act, by its own id, was taken on sessions `ids`, written by the plugin's full name and that id, such as `claude-ui/set-aside/clear`, and with `by: 'prompt'` where a prompt you sent there took it rather than you; no ids note nothing, and an act that is not lowercase letters, digits, hyphens and underscores throws. |
| `marks` | `register(mark)` draws a mark of its own on every session it says something of, on the session's row, its tab and a panel's row naming it, with lines in its row's tooltip and its menu's header, and answers what takes it off ([Marks on a session](#marks-on-a-session)); it throws in a window of its own. |
| `actions` | `register(action)` adds an item to every session's menu, in one of its places, and answers what takes it out again ([Actions on a session](#actions-on-a-session)); `registerHeading(action)` adds one to a project heading's menu in the session list ([Items on a heading](#items-on-a-heading)); both throw in a window of its own, which has no session menus. |
| `panels` | `register(name, type)` draws the panels of its panel type `name`, of kind `window`, as the app's own panel types draw theirs ([A panel your plugin draws](#a-panel-your-plugin-draws), `PanelCode` in the kit's `/app`): `type.mount(slot, host)` is called for each layout entry once its options checked against its `panel.json` have no problem, and again when they change or your code is loaded again, and answers the mounted panel, its body `el` and what the layout tells it: `refresh`, `contextChanged`, `setVisible`, `recheck` and `unmount`, and where it wants them `sessionsChanged`, `viewChanged` and `fullScreenChanged`; `host` is the panel's side of the layout, and `slot.entry` is the layout entry, its `options` as written. |
| `look` | The app's own components, drawn with its tokens, and the helpers they are built with ([The app's components](#the-apps-components)). |
| `log` | `log(level, message)` writes a line to the app's log, `info`, `warn` or `error`, named with the plugin and cut at 4,000 characters, its name included, for what is no problem to show; it throws for another level. |
| `problem` | `problem(text)` says a problem of the plugin's own on the line under the window and in its block in Settings › Plugins, named with the plugin, in place of the last one it said; `problem(null)` takes that one back. |
| `quitting` | `quitting()`, whether the app is quitting, which ends every claude it runs, each session's run going as its claude does, so what a plugin keeps of them it keeps from before the quit; false in a window of its own. |
| `required` | `required(name)` answers what `activate` of plugin `name` answered, for a plugin its manifest `requires`. |
| `recommended` | `recommended(name)` answers what `activate` of plugin `name` answered, for a plugin its manifest `recommends`, while that plugin's code is loaded, and null otherwise. |
| `pages` | `frame(session, url)` gives the address a frame loads the page of session `session`'s link to `url` from, whether its file is gone, and whether it changed since the link was given. |
| `windows` | Its windows of its own: `open({ title, data })` opens one, with its window code started there, and answers its id; `self` says where the code runs, `'main'` or a window's id, and `data()` what that window was opened with; `send(to, message)` reaches its code in a window or in the main window, which hears it with `on(fn)`, what was sent before that code listened included, and one to a window that is not open is dropped; `list()` and `watch(fn)` its windows, with when each last had the focus and came to the top; `raise(id)` brings one forward without the focus; `setTitle(title)` titles the window the code runs in, and throws in the main window, whose title is the app's; `at({ x, y })` answers its window, or the main window, at a screen point. |

Every call the app makes into its window code through `app` is caught: a throw is named with the plugin under the window and written to the log, and a second throw from the same place within a minute stops the plugin until you press Load again on its error line, or the app starts again.
A throw nothing caught, from a callback handed to a component of `look` or from a listener or timer of its own, is named so too where it throws an `Error` whose stack shows the plugin's module, and then any second such throw within a minute stops it.
A window that has stopped responding for ten seconds by Electron's count offers a restart that leaves the plugins' window code out for one start, naming every plugin that has window code, since which one hung it cannot be told.

### The sessions

What a plugin's window code reads of the sessions, hears of them and does with them, `app.sessions`; what is about their tabs is in `app.terminalArea` ([The sessions held in the terminal area](#the-sessions-held-in-the-terminal-area)), and what is about groups in `app.structure`.

| `app.sessions` | What it does |
|---|---|
| `shown()` | The session on show, its `id`, its folder `cwd` and its repository's root `repoRoot`; null for none. |
| `byId(id)` | A session by its id, as below; null for one the app does not have. |
| `all()` | Every session the app has but one being deleted, finished ones included, each as below, in no order to go by. |
| `needsYou(id)` | Why it is marked as needing you: `reasons`, strongest first, each its `type`, `category`, `at`, for a link's its `link`, and for one running when the app closed `how`, as a panel's sessions file gives them ([The sessions](panel-types.md#the-sessions)), and `muted`, whether a plugin's hold holds them back; no reason where it is not marked, null for a session the app does not have. Claude asking or ready is its `status`, not a reason. |
| `links(id)` | Its links of the plugins' kinds, each its `kind`, `key`, `label`, `opens`, `role`, `settled` and `facts`, as the sessions file gives them too; empty for none. |
| `watch(slices, listener)` | Calls `listener` whenever one of `slices` may have changed: `shown`, the session on show; `sessions`, the sessions as the app last read them from disk, and which are being deleted; `statuses`, what a dot shows, and why it needs you, and whether it is finished; `links`, any session's links and what their plugins tell of them; `marks`, what `look.sessionMarks` draws; and `transcripts`, the transcript of the session on show. Of what `byId` says, `nestedUnder` is told by `app.structure.watch`, `projectName` by `app.projects.watch`, and a session held but not listed yet by `app.terminalArea.watch`; a plugin's mark that goes by a session's status, finish or project is told by the slice or the watch of that. |
| `asking(ids)` | The strongest of those sessions that asks for you, as the tab bar's fold reads the tabs it hides, by the strength order, and the words the fold says it with; null where none asks. |
| `open(id, { prompt })` | Opens a session: one held in the terminal area as a press on its tab does, showing it in the pane and starting its claude where it is cold, any other as its menu's Open does, a finished one reopened, and one whose folder is gone only said in a toast; with `prompt`, one that is not running starts with it as its first prompt, while one that runs or is starting is only shown, given nothing. |
| `reveal(id)` | Brings the session list into view and the session's row in it, showing All where another project is on show, or says in a toast why the list leaves it out. |
| `menuItems(id, surface, own)` | Its menu for `look.openMenu`, as the kebab of `surface` lists it, `'tab'` for its tab's and `'panel'` for a panel's row, with `own`, items of the plugin's, under its header. |
| `start(cwd, { from, before, name, prompt, group })` | Starts a new session in `cwd` and opens its tab, answering its id, minted first and handed to `before`, which is awaited, so a part it keeps for the session is there at its first draw; `from` names the session it goes on from, `name` its name, `prompt` its first prompt, and `group` the group of the grouping drawn it is filed in, by its id in `app.structure.groups`. |
| `startInWorktree(project, { group })` | Asks for a name in the app's own dialog and starts a session in a new git worktree of the project; cancelled, it starts nothing, and a project whose folder is gone or that is no git repository is only said in a toast. |
| `fork(id)` | Asks for a name in the app's own dialog and forks the session, as Fork this session does; cancelled, it starts nothing, and one whose folder is gone is only said in a toast. |
| `finish(ids)` | Finishes the sessions of `ids` that are not finished yet and whose claude is not starting, as Finished does, with the plugins' rules that widen it, its question, its toast and its Undo, a running one once its claude has gone; answers whether it went ahead, false where the question was called off or there was none to finish. |
| `stop(ids, { close, toast })` | Asks the claude running in each session's tab to leave, as Stop does, closing the tab too with `close`, and says `toast.said` in one toast, at once and again as each claude goes, whose Undo calls `toast.undo` and starts claude again where it stopped it, as `undoRunning` says. |
| `onPrompt(listener)` | Hears the session a prompt you typed went to, never one claude started itself, such as a scheduled task's. |
| `onFinish(listener)` | Hears the sessions each write of a finish finished, once it is written, a parent finished with its children perhaps as several, each with the whole act, every session the finish was asked to take, one left out or called off included; the listener may answer a function the finish's Undo calls once they are unfinished again. |
| `onContinued(listener)` | Hears each session that goes on from another, with the one it came from and how: a fork (`fork`), the session a `/clear` moves a tab to (`clear`), or one started from another (`start`), a fork's and a start's before its tab opens. |
| `onDelete(listener)` | Hears the sessions a delete you confirmed moved to the trash, once gone, without those whose delete failed or took over 30 seconds. |
| `widenFinish(rule)`, `widenUnfinish(rule)` | Widen a finish a press asks for, and every unfinish, by more sessions ([A finish widened](#a-finish-widened)). |

In a window of the plugin's own, which knows no session, `shown`, `byId`, `all`, `needsYou`, `links` and `asking` find nothing, `watch` hears nothing, and the rest throw, `finish` by rejecting.

| A session | Meaning |
|---|---|
| `id`, `title` | Its id, and its title as the app shows it. |
| `transcript` | Its transcript's path; empty for a session claude has not written yet. |
| `cwd`, `repoRoot`, `isRepo` | Its folder, its repository's root, or its folder outside one, and whether that folder is in a repository. |
| `checkouts` | The checkouts of its repository it worked in, each its `root`, whether it is `gone`, and `at`, when the session last changed a file there. |
| `supersededCopies` | The older copies of its transcript Claude Code kept when another replaced it, each its `stamp`, `at`, when it was replaced, and `missing`, how many of its requests the transcript lacks. |
| `finished` | Whether it is finished. |
| `nestedUnder` | The session it is drawn under by the nesting drawn, its head; null for none. |
| `unstartable` | Why it cannot be started or resumed here because its folder or worktree is gone; null otherwise. |
| `status`, `read` | What its dot shows, null for nothing, and whether the dot shows it read. |
| `projectName` | Its project's name. |
| `siblings` | How many other sessions of its family there are. |
| `worktree` | Its worktree mark, with its `tooltip`, `muted` where it neither runs nor works in a worktree now; null for one that never ran in a worktree and lists no checkouts. |

### What window code can load

Window code loads what is in its plugin's folder: modules, stylesheets and images, by an address made from the module's own, so it holds after the plugin is loaded again.

```js
const logo = new Image();
logo.src = new URL('./logo.svg', import.meta.url).href;
```

A stylesheet names an image by its path from the stylesheet, `url(./logo.svg)`.
An image can be SVG, PNG, JPEG, GIF or WebP, and can also be a `data:` address.

The window's policy refuses it a `fetch`, one of a file in its own folder included, a WebSocket, a script, a stylesheet or an image from the web; and a font of its own ([decided 2026-12-28](decisions/0422-window-code-shows-its-plugins-images.md)).
WebRTC reaches nothing beyond this machine either, but for a host a page in the Editor was let load from ([decided 2026-12-29](decisions/0426-the-windows-connect-only-where-a-page-may-load-from.md)).
A plugin's main code runs on Node, which has the network: ask there and hand the answer to the window code through `app.main`, an image as a `data:` address.
What its links script finds reaches the window code as the facts of its links, `app.sessions.links`.

### A panel your plugin draws

What a panel's `mount(slot, host)` is handed as `host`: where it looks, its header, its place in the window, what the app keeps for its entry, and the sessions its items started.
What your plugin does beyond its panel, it does through `app`, with a panel or without one ([decided 2026-12-28](decisions/0420-a-plugins-panel-has-a-host-of-its-own.md)).

| `host` | What it does |
|---|---|
| `where()` | Where the panel looks from: `tab`, the session on show with its `id`, `cwd`, `repoRoot`, `worktree` and whether its folder was picked, null for none, and `project`, the project on show, null in All. |
| `prepare(options, declaration)` | Checks options against what a declaration of them says, paths on disk included, and finds the folder the panel goes to, that of a `cwd` option declared as a path against the `context`, or else where it looks from; answers `{ problems, dir, folder }`, for `setProblems`, a read or a run, and `setFolder`. |
| `data()`, `keepData(entry)`, `keepSessionData(session, data)` | What the app keeps for the entry: `data()` answers `{ entry, sessions }`; the other two keep the part for the entry as a whole and one beside a session, null forgetting that one, which the app drops once the session is gone. |
| `view()`, `setViews(views)`, `pickView(id)` | The view picked for the panel, else its layout entry's `view`, null for neither; the views its header offers a switch between, with two or more; and a pick kept as a press on that switch keeps one, for a panel that draws the switch itself. |
| `setTabs(tabs)` | Tabs in its header in place of its title; null for none. |
| `setBusy(busy)`, `setEnd(label)`, `setRefreshed(refreshed)` | What its header says of a run: that one is under way, how the last one ended, and when what it shows was made. |
| `setStatus(status, look)`, `setCount(count)` | The dot on its rail icon, and a count beside its title and on that icon. |
| `setProblems(problems)`, `setNotes(notes)` | Why it cannot run, a sentence each, shown in its place; and sentences on its group's note line that do not stop it. |
| `setVacant(vacant)` | Whether it has nothing to show, so a group of such panels takes no room. |
| `setFolder(folder)` | The folder it looks in, named beside its title. |
| `startSession(request)`, `linkedSessions(key)`, `pickSession(anchor, sessions)` | Asks for a session from one of its items, in the app's dialog; the sessions an item started, latest first; and a menu of several of them, to go to one. |
| `fullScreenButton`, `setFullScreen(on)`, `bringIntoView()` | The button that puts the panel full screen, which a `bare` panel places itself; the same without a press; and the panel brought into view, its group unfolded. |

### The app's components

`app.look` holds the app's own components, so what your plugin draws looks and behaves as the app does; `LookKit` in `@ortho-code/claude-ui-plugin-kit/app` gives their types.

| `app.look` | What it does |
|---|---|
| `element(tag, className)` | A new element with its classes. |
| `placeChildren(parent, children)` | Makes `children` the children of `parent`, in that order, moving as few as it can, so a draw that changes nothing moves nothing. |
| `setMarkup(el, markup)` | Gives an element its markup, leaving it alone where it has that markup already, so a press on an icon in it is not lost to a draw. |
| `Keyed` | A class that keeps elements by key: built the first time a draw asks for a key, the same element after that, and taken off by its `sweep()` once the draw before it did not ask for it. |
| `openMenu(anchor, items, follow)` | Opens a menu of `items` under `anchor`; with `follow`, which answers the items as they would be now, an open menu follows the window's state, and closes where `follow` answers null; called again for the same `anchor`, it closes the menu. |
| `kebabButton(className, tooltip, items)` | A ⋮ button that opens the menu `items` answers, asked at each press, and again as the window's state changes while it is open; null opens none, or closes it. |
| `menuCaret()` | The caret after a button's label that says a press opens a menu. |
| `setTooltip(el, text)` | An element's tooltip, null for none. |
| `flash(el)` | A brief wash of the accent colour over what you just jumped to. |
| `mutedText(words)` | Words in the muted ink. |
| `unavailable(control)` | Whether a control is marked unavailable, for a handler that must then do nothing. |
| `wordButton(className)` | A button that reads as words of the line it sits in. |
| `listCard(modifier)` | A card of a list, with its parts: `card`, `content`, `title` and `meta`, the last for you to place. |
| `setFolded(caret, folded)` | Turns a heading's caret to say whether its section is folded. |
| `drawCollapseAll(button, allFolded, reason)` | Draws a button as Collapse all, or as Expand all once everything is folded; unavailable where `reason` says why. |
| `runModal(overlay, escapeValue, bind)` | Shows a modal dialog and answers its result: `bind(finish)` wires its controls and answers what unbinds them, and Esc finishes it with `escapeValue`. |
| `listen(el, type, handler)` | Adds a listener to an element and answers what takes it off, as `bind` above wants. |
| `copyPathItems(path)` | The menu items that copy a path: Copy path, and Copy Windows path after it under WSL. |
| `copyText(text, confirmation)` | Copies to the clipboard and says `confirmation` in the toast, or that it could not copy. |
| `toast(text, actions)` | Says `text` in the app's toast, with a button for each of `actions`, `{ label, run }`, such as an Undo. |
| `promptText({ title, line, value, ok, multiline })` | The app's text prompt: answers the text on OK, or Enter, Ctrl+Enter in a field of several lines, and null on Cancel or Esc. |
| `datePicker(el, onPick)` | The calendar the session list's date filter draws, inline in `el`, telling `onPick` the day picked, null once it is unpicked; its `reset(earliest)` clears it and starts it at its first day to pick. |
| `installSplitResizer(handle, options)` | Tells `options` of a drag of `handle`, a divider, along its axis: as it starts, how far it has gone, and as it ends; what that sizes is yours to do. |
| `actionButton(label)` | The Refresh button of a panel's header, in the header's compact box, `label` its tooltip and its name for a screen reader. |
| `tabsHeader(tabs, controls)`, `HeaderTabs` | A header with tabs where the title would be, then its controls; and the class of those tabs. |
| `viewButton(view, shown, pick)` | A view's button in a switch, the view on show marked pressed; a press on that one, or on one unavailable, does nothing. |
| `relativeTime(iso)`, `momentInLanguage(at)`, `showMoment(el, moment, later)` | How long ago a time was, in the app's words; a moment as date and time in the app's language; and a moment drawn in `el`, kept up to date each minute. |
| `routeLinks(root, open, other)` | Hands a web link pressed inside `root` to `open` and any other link to `other`, never letting it take the window elsewhere. |
| `pill()` | A button drawn as the app's pills. |
| `sessionDot(el, id)` | Makes `el` a session's status dot, by the one rule every dot of the app's follows, a press marking the session `id()` names read where there is something to mark; answers its draw. |
| `sessionMarks(slot, id, 'tab')` | Draws in `slot` every mark the session's tab carries, the app's and the plugins', and answers whether any shows. |
| `tabBar` | The parts of the tab bar as the tabs plugin draws it: a session's tab, `sessionTab(actions)` and `drawSessionTab(els, look)`; its rows' drag, `sortableTabs(row, on)` and `dropSortable(sortable)`; its fold, `foldChevron(line)`, `drawFoldChevron(chevron, direction, label)` and `offerRowFold(chevron, openRows)`; a gone project's mark, `markProjectGone(root, gone, name, mark, size, tip)`; the class of the fold's dot, `nudgeClass(nudge)`; and the mark of a stop claude has not left, `notLeftMark(className)`, built hidden, for the plugin to set its words in and show. |
| `icons` | The app's icons, each as markup: `return`, `worktree`, `star`, `starFilled` and `copy`; and by size, `chevron(direction, size)`, `close(size)`, `outside(size)`, `layers(size)` and `stroke(size, path)`, an icon of your own drawn with the app's stroke, `path` its SVG markup in a box of 16 by 16, such as `<path d="M3 8h10" />`. |

### Which plugin opens a thing

Where more than one plugin in use opens a file or a page, `openers` in `settings.json` names the one a press uses, by the kind of thing:

```json
{ "openers": { "file": "acme/phpstorm" } }
```

Without it, the app's own opener of that kind opens it: one the app registers itself, or else a plugin it ships that opens it, as the Editor opens files and pages; without one, the first plugin that opens it, by name.
A plugin chosen that does not load, or opens nothing of the kind, gives way to the next of these.
A web address is the app's own to open, in the browser.

### Actions on a session

A plugin's window code adds items to a session's menu with `app.actions.register`, which the menu holds on the session's row, its tab and a panel's row naming it alike ([decided 2026-12-17](decisions/0371-a-plugin-adds-actions-to-a-sessions-menu-in-named-places.md)).
An item goes in one of the menu's places, after the app's own items there, the plugins' items in a place in the order of the plugins' full names, each plugin's in the order its code registers them, unless the item names the items it goes before, `before` below, or `sessionActions` in the user's settings moves or hides it by its full name ([Settings](guide/settings.md)):

| Place | The app's own items there |
|---|---|
| `open` | Open, Show in list, Fork this session |
| `linked` | Siblings, each kind's links, Worktrees, Scheduled |
| `organise` | Mark as read, Clear needs you |
| `copy` | None: Copy session id is the shipped plugin `claude-ui/copy-session-id`'s |
| `leave` | Stop session, Finished; on a finished session, Reopen, Unfinished, Delete session… |

| An action | Meaning |
|---|---|
| `id` | Required: its id in the plugin, lowercase letters, digits, hyphens and underscores, starting with a letter or digit; its full name is `<vendor>/<name>/<id>`. |
| `place` | Required: one of the places above. |
| `finished` | `true` to add it to a finished session's menu too; without it, only to a session not finished. |
| `item(session, { surface })` | Asked each time a menu is built: the session as `sessions.byId` gives it, and where the menu was opened, `row`, `tab` or `panel`; answers `{ label, unavailable, run }`, or null to leave it out of this session's menu. An item with `unavailable` is drawn dimmed with that reason, or left out, as `unavailableItems` says, and its `run` is not called; an `unavailable` that is empty is a mistake, as a throw is. `run` may answer a promise of whether it went ahead, which the bar of selecting several reads (below). An item may give `submenu`, a list of items each with a `run`, in place of its own `run`: a press opens them; an item with both, with neither while it is available, with a submenu that is not a list of items, or with a submenu inside its submenu is a mistake, as a throw is; an item with `checked` is drawn ticked, and one with `separator` is a rule between items, the menu leaving out one at an end or beside another. An item may also give `before`, a list of item names by the names `sessionActions` gives them, such as `finish` or `acme/todo/later`: it goes just before the first of them in its place, or with none there where it would have gone, each item placed against the order the ones before it left, as Close tab of `claude-ui/tabs` names `finish`; on the bar of selecting several it names the bar's buttons on show, `finish`, `stop`, `unfinish` and `delete`, and the plugins', and with none there it goes after the bar's own; a close's toast and a submenu keep their order, and a `before` that is no list of names, or on an item of a submenu, is a mistake, as a throw is ([decided 2026-12-23](decisions/0413-a-plugins-item-names-the-items-it-goes-before.md)). |
| `several(sessions, { surface, putBack, again })` | Its item for several sessions at once, answered as `item`'s, or null to leave it out ([decided 2026-12-22](decisions/0393-a-plugin-acts-on-several-sessions-and-stops-them.md)). On `bar`, the bar of selecting several draws it as a button after its own, or where its `before` places it, for the sessions ticked on show, and unticks them once it ran, or, where its `run` answers a promise, once that says it went ahead, a promise of `false` unticking nothing, as for a dialog called off; a button whose item has a `submenu` opens it as a menu, each of its items unticking as the button would; a finished bar has it only with `finished`. On `closed`, a close's toast offers it, while available, for the sessions whose tabs the close removed, `putBack` puts those tabs back, for an Undo of the action's own, and `again` brings the close's toast back, for an item called off; an item with a `submenu` is left out there, since a toast holds no menus. Without it, the action is offered one session at a time only. |

`register` throws for an action without an id, an id not written as above, a place not in the table, an id the plugin registered already, and in a window of its own, which has no session menus.
Nothing else loads a plugin that only adds actions, so its `window` says `start`; a menu opened before its `activate` has run gains its items once the window's state next changes, as an open menu follows it.
An open menu asks every `item` again each time it follows the window's state.
A throw from `item` leaves the item out of that menu, and is named with the plugin as any throw through `app` is, as is one from `run`; a second from the same action within a minute stops the plugin.

```js
export function activate(app) {
  app.actions.register({
    id: 'copy-title',
    place: 'copy',
    finished: true,
    item: (session) => ({ label: 'Copy title', run: () => void app.look.copyText(session.title, 'Title copied.') }),
  });
}
```

### Items on a heading

A plugin's window code adds items to a project heading's menu in the session list, and to a group's with `app.actions.registerHeading` ([decided 2026-12-22](decisions/0399-a-plugins-item-opens-a-submenu-and-sits-on-a-headings-menu.md)).
Its `item(heading)` is asked each time the menu is built, `heading` being `{ kind: "project", project }` with the folder the project's sessions group under, or a group's heading, `{ kind: "group", project, grouping, group }` with the grouping's full name and the group's id, each with `filtered`, whether a filter narrows the list, and answers an item as a session's action does, a `submenu` included, or null to leave it out of that heading's menu.

| Place | After |
|---|---|
| `create` | the ways to start something there: New session, New worktree session…, New session in group |
| `own` | the heading's own items: Select sessions…, and on a project's also Rename…, Copy path, and Copy Windows path under WSL |

The plugins' items in a place come in the order a session's menu has theirs: by the plugins' full names, each plugin's in the order it registered them.
`registerHeading` throws for an id not written as a session action's, a place not in the table, an id the plugin registered already as a heading action, and in a window of its own.

### Data per session

A plugin's window code keeps something of its own beside a session with `app.sessionData`, which the app keeps for it in a file of the plugin's own, `plugin-sessions/<vendor>/<name>.json` beside the app's data ([decided 2026-12-18](decisions/0377-a-plugins-data-per-session-is-kept-by-the-app.md)).
The app keeps a part without reading it, so its shape is the plugin's, anything JSON can write; the main window holds every part of the plugins in use before any plugin's `activate` runs, so `get` answers at once, there and at the first draw too.

```js
export function activate(app) {
  const session = app.sessions.shown();
  if (session && app.sessionData.get(session.id) === undefined) void app.sessionData.keep(session.id, { seen: new Date().toISOString() });
}
```

- A session's part goes when the app deletes the session, at once from every plugin's file, and otherwise at a write of the plugin's file once the session has neither a transcript on disk nor a tab.
- A plugin switched off in the settings keeps its parts, which the app hands no window and writes nothing to, but for a delete: one of a session the plugin kept a part for writes its file without that part, and without any other session gone meanwhile; they are there again once it is back.
- `keep` throws for a part JSON cannot write, such as a function; `watch` hears the plugin's own keeps, and a part the app dropped, but not another plugin's change.
- In a window of the plugin's own, which holds no parts, `get` answers undefined, `watch` hears nothing, and `keep` throws.
- A fork or a session that follows a `/clear` starts with no part, since a part goes by the session's id; a plugin that carries one over hears it go on from the other with `app.sessions.onContinued`.
- Beside its parts, a plugin keeps one part of its own that is no session's with `app.data`, in the same file, such as a list of shelves with no session on them yet; it stays whatever sessions go, and goes with the file ([decided 2026-12-22](decisions/0398-a-plugin-keeps-data-of-its-own-and-hears-a-session-go-on-from-another.md)).

### Marks on a session

A plugin's window code marks a session with `app.marks.register`, and whatever draws the session draws the mark: the session list's row, at the end of the line under its title or as a button at the row's end before its menu, its tab, among the tab's own marks, and a panel's row naming it, beside its dot ([decided 2026-12-21](decisions/0380-a-plugin-marks-a-session.md)).
Each mark is an icon with its words on hover, pressable where the plugin gives a press, classed by its full name as a kind's mark is, `acme--jotter--jot-badge`; several plugins' marks go by full name.
A mark adds a line to the session row's tooltip and to its menu's header too, where it says one, whether or not it shows a mark on that surface.
A section's `hides` takes a mark off its rows by its full name, which the manifest's `marks` lists so a view is checked before any code loads; a mark of a plugin not in use hides nothing there, as its names in a query hold of nothing.

| A mark | Meaning |
|---|---|
| `id` | Required: one of the ids its manifest's `marks` lists; its full name is `<vendor>/<name>/<id>`. |
| `icon` | Its icon, by name from the app's set; `list` in place of one this version does not have. |
| `at` | `end` to draw it on the session list's row as a button at the row's end, before the row's menu, on every row but a finished session's, whose end holds Reopen and Delete, where a mark you toggle on any session, such as a star, has room and a full button's box; `line` or left out, at the end of the line under the title. A tab and a panel's row draw it among their marks either way. `edge` draws it as the left edge of the session's row in the session list and in a `session-view` panel, muted, while it says something, on every row but a finished session's, its mark on no other surface, its icon unused, the lines it gives still drawn, the accent edge of a session whose claude runs drawn over it, as the tabs plugin marks a session with a tab. |
| `of(session, { surface })` | Asked each time a surface draws the session, `row`, `tab` or `panel`, the plugin's parts beside each session changing among them: answers `{ mark, tooltipLine, headerLine, stateLine }`, or null for nothing there. `mark` is `{ tooltip, press, icon }`, `press` left out for a mark that only informs and `icon` for one other than the mark's own `icon`, such as `star-filled` for a session starred and `star` for one not, or null for no mark on this surface; `tooltipLine` is a line of the row's tooltip, after the app's own, and `headerLine` a line of the menu's header, after the app's own and before why the session cannot run; `stateLine` is a line among the row's states, after the app's own, where a view's section lists each state a session is in (`"lines": "state"`), the first under the title where the app has none, and kept where the section's `hides` takes the mark off, since it says the mark in words. |

`register` throws for an id the manifest does not list, one the plugin registered already, an `at` that is none of `line`, `end` and `edge`, and in a window of its own, which draws no sessions.
A throw from `of` leaves the mark out of that draw, and is named with the plugin as any throw through `app` is, as is one from a press.

```js
export function activate(app) {
  app.marks.register({
    id: 'jot',
    icon: 'book',
    of: (session) => {
      const jot = app.sessionData.get(session.id);
      return jot === undefined ? null : { mark: { tooltip: jot.text }, tooltipLine: `Jot: ${jot.text}` };
    },
  });
}
```

### The sessions held in the terminal area

A plugin's window code reads what a tab bar draws a session's tab with, so a bar of its own draws what the tabs plugin's bar draws ([decided 2026-12-22](decisions/0407-a-plugin-reads-the-sessions-held-in-the-terminal-area.md)): `app.terminalArea.runs()`, the sessions held in the terminal area, running or cold, every project's, each with its `run`, a key the same for as long as the session is held while `/clear` or claude's own `/resume` moves it to another session, which a bar keeps its order by, whether it is starting or stopping and what its tab says of a stop claude has not left, which `app.look.tabBar.notLeftMark` draws; a session's dot through `app.look.sessionDot`, and every mark its tab carries, the app's own and the plugins', through `app.look.sessionMarks`, each by the rule the app draws them with; the projects in your order, their names and the one on show through `app.projects`, and the groups drawn through `app.structure`; and the strongest of several sessions that asks for you through `app.sessions.asking`, as the tab bar's fold says it of the tabs it hides.
A bar that watches with `app.terminalArea.watch`, with `app.sessions.watch` for `statuses`, `marks` and `shown`, and with `app.projects.watch` and `app.structure.watch` is drawn again whenever what it reads may have changed.
It acts as the tabs plugin's bar acts, through the same paths ([decided 2026-12-22](decisions/0408-a-plugins-bar-takes-the-terminal-areas-strip.md)): `app.sessions.open` for a press on a tab, `app.terminalArea.pressTabButton` for its button, by the rule `tabButton` draws it with, `app.sessions.menuItems` for its kebab, `app.sessions.reveal` and `app.projects.reveal` for its names, the first when its tab on show is pressed while `app.terminalArea.typing()` says the keyboard is in its terminal; it draws with the app's tab (`look.tabBar.sessionTab`, `look.tabBar.drawSessionTab`) and its drag and fold; and `app.terminalArea.setBar` puts it in the strip above the pane, beside every other plugin's bar, one above the other ([decided 2026-12-23](decisions/0411-every-plugins-bar-shows-in-the-strip.md)), taking it out as the plugin goes.

```js
// One entry of such a bar, for session `id`: its dot, built once, and its marks, drawn again at every change.
const drawDot = app.look.sessionDot(dot, () => id);
const draw = () => {
  drawDot(id);
  marks.hidden = !app.look.sessionMarks(marks, id, 'tab');
};
app.terminalArea.watch(draw);
app.sessions.watch(['statuses', 'marks'], draw);
```

| `app.terminalArea` | What it does |
|---|---|
| `runs()` | The sessions held, running or cold, in the order the terminal area took them up, which a drag in the tab bar does not change: each its `id`, its `run`, whether it is `cold`, `starting` or `stopping`, and `notLeft`, what its tab says beside its name of a stop claude has not left. |
| `watch(listener)` | Hears that the sessions held may have changed, one's start or stop included; answers what stops it. |
| `hold(ids)` | Holds those sessions for the plugin, cold where nothing runs them yet, in place of what it held, until the plugin goes; a cold session that no plugin holds and that is not on show is let go, its needs-you mark kept, and one finished or not listed is not held. |
| `onPutBack(listener)` | Hears the sessions an Undo of a close, a finish or a plugin's stop put back, in the order it put them back. |
| `showTab(id)` | Shows a session's tab, opening one without starting claude where it has none, as a session restored at launch is. |
| `tabButton(id, choice)` | What the button of its tab does and draws for `choice`, a value of the tabs plugin's option `button`; null for a session not held, or for no button. |
| `pressTabButton(id, choice)` | Presses that button; nothing while it is unavailable. |
| `leaveItem(id, action)` | Its leave item `stop`, `close` or `finish` as its menu builds it, by the menu's rule, which while claude is leaving for another offers the item that takes that leave over: its words, why it is unavailable, whether it is the force of the leave under way, once forceable, and its press; null for a session not held. |
| `close(ids)` | Closes the tabs of several sessions at once, as the bar of selecting several does: the cold ones with one toast whose Undo puts them back, a running one once its claude has gone. |
| `setBar({ el, edge })` | Puts a bar of the plugin's and the line under it in the strip above the pane, in place of the one it put there before; every plugin's bar shows, one above the other, ordered by the plugins' names, the first ending in the full-screen button. `setBar(null)` takes it out again, as the plugin going does. |
| `typing()` | Whether the keyboard is in the terminal of the session on show. |
| `returnTo(answer)` | Answers, for a switch to a project where no session runs, which of its sessions held in the terminal area to select, cold; one plugin's answer at a time, taken back as the plugin goes. |

In a window of the plugin's own, which has no terminal area, `runs`, `tabButton` and `leaveItem` find nothing, `typing` answers false, `watch` hears nothing, and the rest throw.

### A transcript reader

A plugin's window code gives the terminal area a view of the session on show with `app.transcriptReader.register(make)`: the history the app ships, `claude-ui/history`, is one, and there is one at a time.
The terminal area places it: in its drawer over the tab's terminal, listed on the drawer's rail, or over the whole pane of a tab with no claude behind it that is neither starting nor refused a start, under the sentence the pane says there and the button that starts the tab; with a bar of its own beside the terminals; and with Ctrl+Shift+↑ and ↓ to step through it while a tab is on show and the terminal area has the keys.
The terminal area decides where it stands and tells it, so it opens and leaves the same way whoever draws it, and gives the keys back to the terminal when it leaves a live tab.

`make(place)` is handed what the terminal area offers, and answers the view.

| The place | Meaning |
|---|---|
| `open()` | Open the view on the tab on show: over its terminal, or over its pane where it has no claude. |
| `leave()` | Close it: over a live tab the keys go back to the terminal, over a cold tab's pane its sentence comes back. |
| `relist()` | Say that what the drawer's rail lists of it may have changed. |
| `fullScreenButton` | The drawer's Full screen button, for the view's head. |

| The view | Meaning |
|---|---|
| `el` | What the terminal area places. |
| `bar` | Drawn beside the terminals, or null for none. |
| `entry` | `{ icon, label, listed() }`: how the drawer's rail lists it, while `listed()` says so; a cold tab's button to open it reads `Show` and its label in lower case. |
| `follow(session)` | The session on show changed, null for none; a view open on the session it leaves must call `leave()` first, since the terminal area does not close it. |
| `forget(session)` | That session's tab has gone. |
| `placed(where, how)` | Where it now stands: `closed`, `drawer` or `whole`; for `whole`, `how` is `{ sentence, start }`, to draw with it; closing because something else took the drawer, `how` is `{ taken: true }`. |
| `step(by)` | Ctrl+Shift+↑ (`-1`) or ↓ (`1`) while it is open: answers whether there was anywhere to go, and ↓ with nowhere to go leaves a live tab's drawer. |
| `openLast()` | Ctrl+Shift+↑ while it is closed. |
| `setLive(live)` | Whether the tab on show's terminal is in view. |

`register` throws while another view is registered, and in a window of its own; with the history the app ships in use too, the one whose window code starts first holds the place and the other's `register` throws, the history losing its older-copy mark with it, so a view of your own needs `claude-ui/history` switched off in `plugins`; a throw from `make` comes back from `register`, and a throw from any of the view's calls is named with the plugin, as any throw through `app` is.
`app.sessions.watch(['transcripts'], listener)` tells it whenever the transcript of the session on show may have grown, and also when any other transcript changes on disk, and its main code reads it with the kit's `readHistory`.

## Main code

A plugin's main code is the module its `main` names, run on the app's Node in a worker thread of the plugin's own, exporting `activate(host)`; `@ortho-code/claude-ui-plugin-kit/main` gives the types of what it is handed, and helpers it bundles, among them `git`, `failure` for what a failed git call said, `parseNameStatus`, `parseNumstat` and `parseUnified` for what git's diffs print, `markWords`, which marks the changed words in a hunk's rows, `resolveRepo` for the repository a folder is in, `DataFile` for a file of its own in its data folder, read and written whole one write at a time, and `tieToHost`, which hands the lines those helpers log to `host.log` and reads the bases kept for a project through the host.
`@ortho-code/claude-ui-plugin-kit/main/experimental` gives more, which may change in any version: `readHistory` and `readCopy` for a transcript's requests and claude's replies as the history reads them, from it or from an older copy of it, `touchedFiles` and `sessionFileDiff` for the files a session read or changed, `fileDiff` and `pathCheckout` for a file's changes in its checkout, and `candidates`, `baseCount` and `baseLayers` for the bases those are measured from, with `branchOf` for the branch a checkout has out.
The app starts it when the plugin's window code first calls it or listens to it with `on`; after it stopped, the app starts it again at once where the window code listens to it, with `on` or `onRestart`, else on its next call.
A stop is said under the window, and a second within a minute leaves the main code stopped until the plugin starts afresh, as by Load again on that line, or the app starts again, its calls failing at once, while the window code goes on.

| `host` | What it holds |
|---|---|
| `plugin` | Its `name`, and `data`, the path of a folder of its own to keep files in, which is there when it starts. |
| `window` | Its window code's end: `handle(method, fn)` answers `app.main.call(method, ...args)` with what `fn` returns, and `send(event, ...args)` reaches `app.main.on(event)`. |
| `log` | `log(level, message)` writes a line to the app's log, `info`, `warn` or `error`, said with the plugin; it throws for another level. |
| `bases` | The bases kept for each project, which the app keeps for every plugin, the base picker's among them: `kept(repoRoot)` reads them for a repository's root, the project's and each branch's, and `keep(repoRoot, branch, ref)` keeps `ref` for the project, or for its branch `branch` where that is not null, `ref` null clearing it. |

Its worker is ended when it holds its thread for about five seconds on end while a call waits, as a loop that never yields does, and when it throws outside a `handle` and does not catch it; either fails every call waiting.
A call that only waits, as on git or a timer, keeps the worker however long it takes, and a throw inside a `handle` answers the call with it, as does an answer that cannot be sent, such as a function.
A plugin can declare its calls and events as interfaces in a file both its window code and its main code import, as the plugins the app ships do in `calls.ts`: `answerAll` and `eventsTo` from `@ortho-code/claude-ui-plugin-kit/main` answer and send by them, and `callsTo` and `eventsFrom` from `@ortho-code/claude-ui-plugin-kit/app/helpers` call and hear by them, so a call by a wrong name, with wrong arguments or read as the wrong answer fails to compile, on the main side where the calls object is typed by the interface, as the shipped plugins' are.
Every plugin's worker runs in one host process, so a crash of that process, such as in a native module, stops every plugin's main code: the host is started again on the next use, and a second crash within a minute leaves it stopped until a plugin starts afresh, one is switched on or off or changes, or the app starts again, and a plugin whose main code stopped with it both times stays without it until that plugin itself starts afresh.
A plugin asking for its main code while the host is left stopped is told under the window that it does not run, which counts as no stop of its own; it has it again once the host may start, at once where its window code listens to it, else on its next call.

## Testing a plugin

A plugin the app ships keeps its tests in its own folder's `test/`, and tests itself with the plugin kit's testing part, `@ortho-code/claude-ui-plugin-kit/testing` (`packages/plugin-kit/`), which does what the app does with a plugin, by the app's own code; a plugin imports its own folder and the kit by its package name, nothing else, its script the contract, `@ortho-code/claude-ui-plugin-kit`, alone:

| Function | What it does |
|---|---|
| `readPlugin(dir, beside)` | Reads the plugin in `dir` as the app does: its `plugin.json` checked, the needs-you categories its `needsYou` lists placed among the app's and the types it lists checked against its kinds and those categories, and the views its `views` lists checked as the app checks them, by the app's fields, the plugin's own kinds' and the session fields and marks of the plugin and of `beside`, other plugins `readPlugin` read that are in use with it, in `views` by their ids; `problems` holds what keeps a part of it from being used, and `notes` what the app notes and ignores, as its log would say them. |
| `drawnAs(plugin, kind, known, role)` | How the window colours a link of `kind` that the plugin knows as `known`, for a session whose role on it is `role`: its tone, its words, and whom it waits on. |
| `stylesheetProblems(css)` | What in a stylesheet's text draws outside the tokens, a sentence each with its line: a colour written out as a hex value or a colour function, or a `font-family` but through a token, in a declaration that starts its line; empty for one that draws only in tokens; a named colour such as `red` is not found. |
| `runPlugin(plugin, { sessions, held, options, requires, data, env })` | Runs its script once as the app does, the TypeScript beside the one its manifest names where there is one, handed `sessions` and `held` as a full run, with its `options`: what the app keeps of the run, its links, what it knows of them, its `problem` and when it runs next, checked against its kinds and those of the plugins in `requires` it adds to; or why the app refuses the whole output; and in both `log`, the lines the app's log gets of what it wrote on stderr. `data` is its data folder, kept between runs where a test gives one, and `env` adds variables, such as a stand-in for a program it runs. |

```ts
const plugin = await readPlugin(path.resolve(__dirname, '..'));
expect(plugin.problems).toEqual([]);
expect(drawnAs(plugin, 'acme/tickets/ticket', { facts: { state: ['blocked'] } }, 'owner').tone).toBe('danger');
```

Install the kit in your plugin's folder with `npm install --save-dev @ortho-code/claude-ui-plugin-kit@next`.
A plugin the app ships has it from the repository instead: its `tsconfig.json` extends the kit's base, `packages/plugin-kit/tsconfig.plugin.json`, which resolves the kit's package name.
[`packages/plugin-kit/sample/acme/todo/`](../packages/plugin-kit/sample/acme/todo/README.md) is a plugin outside the app on the packed kit, with a links script, window code, main code, unit tests and window checks.

### A plugin's window checks

A plugin checks what the window makes of its runs in its folder's `test/window/`, with the kit's window part, `@ortho-code/claude-ui-plugin-kit/window`: the app's window, built and headless, with a stand-in for its main process, which a check boots with its plugins in use and what their runs printed.
What that part gives is promised; `@ortho-code/claude-ui-plugin-kit/window/experimental` gives all of it and more that may change in any version: what the window asks main and hears from it, by the app's own names (`app.calls`, `app.emit`, `app.hold`), and what the stand-in for main answers the plugins the app ships, such as a checkout's changes and a session's history.
`npm run test:renderer` runs them with the app's own window checks, as Playwright's project `plugins`, after building the window.

| Name | What it does |
|---|---|
| `test` | Playwright's `test`, with `app` and `page`: `app.boot({ plugins, runs, sessions })` loads the window with `plugins` in use, as `readPlugin` read them, their needs-you categories and types among the app's, their views beside the app's own, Everything, their options in Settings, their window code served from their folders and their panel types placed, their main code run on Node (below), and what each one's run in `runs`, by its name, printed; `app.run(plugin, result)` tells it of a plugin's next run, as main does. |
| `session` | A session to list, with whatever the check sets of it. |
| `app.keptData`, `app.keptSessionData`, `app.openedLinks` | What the plugin named keeps of its own now and beside each session, by the session's id, what the check booted with included; and the addresses the window asked to have opened in the browser since the last boot, in order, of which the app itself opens only an `http` or `https` one. |
| `row`, `rows`, `rowMark`, `tab`, `tabs`, `menuItem`, `toastButton` | The session list's rows, a kind's mark on a row, the tabs, a menu's item and a toast's button, by what a person reads on them: the window's markup a plugin's checks name, kept in one place. |
| `pickView`, `viewMenu`, `chooseProject`, `tabBarProject`, `tabBarGroup` | Picking a view from the session list's view menu and the menu's button, the project switcher, and a project's or group's place in the tab bar. |
| `project`, `projectHeading`, `group`, `groupHeading`, `groupHeadings`, `titlesIn` | The session list's section for a project or a group and its heading, every group heading's name, and the titles of the rows inside a part of the list. |
| `tabLabels`, `tabLabel`, `tabLabelsIn`, `tabBarRows`, `tabBarFold`, `tabBarProjects`, `tabBarProjectRow`, `tabBarGroups`, `tabBarGroupRow` | The tabs' labels, the tab bar's rows and its fold, and its names of projects and groups with the row each heads. |
| `withLayout`, `railItem` | A layout file to boot with, and a folded panel's button on its rail. |
| `settingsFileWith` | A `settings.json` holding what a check gives. |
| `openSettings`, `clickAcross`, `allowClipboard`, `clipboardText` | Settings opened on a section, a press with something happening while the button is down, and what the window copied. |
| `markerPlugin` | A stand-in plugin, `acme/marker`, that marks each session it keeps a text beside. |
| `listPlugin`, `withList`, `panelRow` | A stand-in plugin with a list panel, `acme/list`; a layout holding that panel and the rows it prints, each a text and the session it names; and a list panel's row by its text: for a check of what a plugin draws on a panel's row, or adds to its menu. |
| `lookOf`, `token` | What a control shows, its fill, outline and mark's colour as computed, and what a colour token, such as `--failed`, resolves to, to hold a look to the token it names. |
| `HOME`, `PROJECT`, `OTHER` | The home folder the stand-in for main gives, for a session's files, the project a session is in unless it says otherwise, and a second project. |
| `expect` | Playwright's `expect`. |

A plugin's main code runs on the Node that runs the checks, in a worker of its own as in the app, though the app's own Node can be another version; it is the module the manifest names, so build it before the checks, as the window code.
`mains` in what a check boots with gives, by the plugin's name, its `data`, the data folder, a new one for each boot without, and `env`, variables beside those the checks run with.
A check fails when its plugin's main code stops or logs an error while the check runs, even where nothing in the window shows it.
The Editor, the Explorer, the history and the tabs are in use in every check that does not switch them off; any other plugin the app ships, the groups and the parents plugins among them, is not.
For a check of what a plugin does beside groups or nested sessions, `…/window/experimental` has two stand-in plugins, `shelvesPlugin` with a grouping and `threadsPlugin` with a nesting, and `arranged` for what they keep.
The main code of the Editor, the Explorer and the history is not run: the stand-in for main answers for them, from what `…/window/experimental` lets a check boot with.

A panel's script is not run either: `printed` gives, by the panel type's full name, what it prints on every run, a list as the object its script would print as JSON, a `command` type's text as it is; a type left out prints nothing, its panel still busy.

```ts
await app.boot({ plugins: [notes, await listPlugin()], sessions: [noted], sessionData, ...withList([{ text: 'The login', session: noted.id }]) });
await expect(panelRow(page, 'The login').locator('.acme--notes--note-badge')).toBeVisible();
```

```ts
test('a ticket of yours that is blocked draws its mark red', async ({ app, page }) => {
  const run = runPlugin(tickets, { sessions: { [fixing.id]: [named('T-7')] }, env: tracker.env });
  await app.boot({ plugins: [tickets], runs: { [tickets.name]: run }, sessions: [fixing] });
  await expect(rowMark(page, fixing.title, 'acme/tickets/ticket')).toHaveClass(/\btone-danger\b/);
});
```

## Versions

`plugin.json`, the records and what the script prints each carry a `format`, the number of its shape.
What a later version of the app adds is added as new fields, which this version ignores; a change that would break a plugin written for this version is a new number, which this version refuses.
The window API has a version of its own, which `window.api` names: a major, and a minor that each addition raises, so what a later minor adds is marked in this document with the minor it came in.
`version` in `plugin.json` is the plugin's own, and the app compares it with no other version; raising it changes the file, so a links script is handed every session again, as after any change to it.

## An example: a todo list

A plugin linking each session a todo list names to the items that name it, from a markdown file where an item is a `- [ ] Title` line and a session is named by an indented `Session: <id>` line under it.

<!-- checked: plugin.json -->
```json
{
  "format": 1,
  "version": "1.0.0",
  "title": "Todo list",
  "description": "The items of a todo list that name a session.",
  "links": {
    "kinds": [
      {
        "id": "todo",
        "icon": "check",
        "one": "todo item",
        "many": "todo items",
        "how": "in your todo list",
        "menu": "Todo items",
        "has": "is named by a todo item",
        "pill": { "words": "Todo", "tooltip": "Show only sessions a todo item names" },
        "inTooltip": true
      }
    ],
    "run": "links.mjs",
    "interval": "1m"
  }
}
```

It reads no transcript, so every run is handed every session, and what it prints replaces all its links; the interval picks up an edit to the list within a minute.

```js
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const file = join(homedir(), 'TODO.md');
const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
const sessions = {};
let item = null;
lines.forEach((line, at) => {
  const open = /^- \[ \] (.+)$/.exec(line);
  if (open) item = { title: open[1], line: at + 1 };
  else if (!/^\s/.test(line)) item = null;
  const named = item && /^\s+Session:\s*(\S+)/.exec(line);
  if (!named) return;
  const links = (sessions[named[1]] ??= []);
  // A key is a session's link of the kind once: a second item of the same title would make the whole output wrong.
  if (!links.some((link) => link.key === item.title)) links.push({ key: item.title, label: item.title, opens: { file, line: item.line } });
});
process.stdout.write(JSON.stringify({ format: 1, sessions }));
```
