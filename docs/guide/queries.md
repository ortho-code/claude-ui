# Queries

The field at the top of the session list, under the view menu, searches and filters in one, within the view on show.
Type words to find sessions by what they say, and terms such as `is:running` to narrow the list by what they are.
The funnel at the field's end opens the filters beside the session list, and "Every field and the syntax" at their foot unfolds a card of the same, where pressing a value adds its term to the field.

## Writing a query

| You type | The list shows |
|---|---|
| `fix login` | sessions with both words, each anywhere in the session's texts |
| `"fix login"` | sessions with the words together, in one text |
| `is:worktree is:running` | sessions in a worktree whose claude runs: terms side by side must all hold |
| `is:worktree AND is:running` | the same: `AND` is a space |
| `is:worktree OR is:running` | sessions in a worktree, or whose claude runs: either side may hold |
| `-is:worktree` | every session not in a worktree |
| `-is:worktree is:running OR is:gone` | sessions running and not in a worktree, or whose folder is gone: terms side by side bind tighter than `OR` |
| `status:busy,waiting` | sessions whose claude is busy or waits for you: a comma gives any of a field's values |
| `claude-ui/groups/group:"code reviews"` | a value with spaces, in quotes |

`AND` and `OR` count only in capitals; a lower-case `or` is a word.
Parentheses are not read yet, so `(` or `)` outside quotes makes a query that does not read.
Capitals do not matter anywhere else: not in a field's name, its values, a day or a word.

## Words

Each word must be in one of a session's texts: its title, its first prompt, its folder, its group's name, or a link it has, of a kind whose plugin lets words search its links, by its label or a name its plugin gives it, or a text a plugin keeps beside it where the plugin lets words search it.
A word is matched as part of a text, so `log` finds "login"; quote a phrase to find it whole.
A session's id is matched from its start or its end only, so a pasted id, or a short form of one cut from either end, finds the session, while a short number does not match every id it happens to be in.

A word starting with `-` means not, a word whose part before a colon is letters reads as a field, and a parenthesis keeps the query from reading, so put such a word in quotes to search for it: `"-text"`, `"TODO:"`, `"is:worktree"`, `"fix(login)"`.

## Days

`active:` and a plugin's field of a moment, such as `claude-ui/set-aside/due:`, take a day:

| Value | The day |
|---|---|
| `2026-11-01` | that date |
| `today`, `yesterday`, `tomorrow` | that day |
| `today-30d`, `today+1w` | that many days or weeks from today |

A day runs from midnight to midnight in your time zone, and the comparisons are against that day:

| Term | Holds for |
|---|---|
| `active:today` | active at any time today |
| `active:>=today-7d` | active today or in the 7 days before |
| `active:<today-30d` | last active before the day 30 days ago |
| `active:<=2026-11-01` | last active on 1 November or before |
| `active:>2026-11-01` | active after 1 November |

## Fields

| Field | Values | Holds for a session that |
|---|---|---|
| `is:` | `working` | has a tab |
| | `running` | runs claude in its tab |
| | `asking` | asks for you now, as its dot and the switcher's count say it: not marked read, not held back by a plugin's hold, such as a set-aside mark |
| | `finished` | is finished; of the views the app ships, only Everything and the views plugin's Finished hold finished sessions |
| | `worktree` | shows the worktree mark |
| | `gone` | cannot run because its folder is gone |
| | `sibling` | shares its conversation with other sessions |
| | `parent` | is a parent, the session a piece of work hangs from |
| | `child` | is under a parent, in its piece of work |
| | `ready-to-finish` | has a link of a kind that settles, and every such link it has is settled, as each kind says |
| | a plugin's session field, by its full name, such as `claude-ui/pins/pinned` or `claude-ui/set-aside/set-aside` | as its plugin says it, such as pinned, or set aside with a day or whenever |
| `has:` | a kind of link, by its full name, such as `claude-ui/pull-requests/pr`, or a plugin's session field, by its full name, such as `claude-ui/notes/note` | has a link of that kind, or what the field says, such as a note; each kind and field that gives one, as its plugin says it |
| `status:` | `busy`, `waiting`, `ready`, `background` | has a claude doing that |
| `needs:` | `any` | needs you for any reason, read ones included, or whose claude waits for you, or is ready and not marked read |
| | a category: `your-turn`, `back-to-work`, `look-again`, `reminders`, `finish-up`, or a plugin's by its full name, such as `claude-ui/pull-requests/ready-to-merge` | needs you for a reason in that category |
| | a type: `claude.asks`, `claude.ready`, `app.was-running`, or a plugin's by its full name, such as `claude-ui/pull-requests/pr.merged` or `claude-ui/set-aside/reminder` | needs you for that reason |
| `project:` | `current`, or text | is in the project on show, or in every project while All is on show; or is in a project whose name holds the text |
| `claude-ui/groups/group:` | text | is in a group of yours whose name holds it; a grouping of a plugin's gives a field of its own, by its full name, as this one is the groups plugin's |
| `title:` | text | has a title that holds it |
| `active:` | a day | was last active then |
| a plugin's field of a moment, by its full name, such as `claude-ui/set-aside/due:` | a day | has that moment then, such as coming back from being set aside |
| `<kind>:` | a role of the kind, or a link's key or name | has a link of that kind you have that role on, or one with that key or a name its plugin gives it; a field per kind of link that has roles, named by the kind's full name, such as `claude-ui/pull-requests/pr:own` |
| `<kind>.<field>:` | the field's values | has a link of that kind holding that value, as its plugin says it, such as `claude-ui/pull-requests/pr.state:merged` |

`needs:` lists the categories and types the app ships, as `needsYou` in [Settings](settings.md) changes them ([Status and what needs you](status.md)); the card beside the field lists the ones in force when it opens.
A role, a field's value and `is:ready-to-finish` are what a link's plugin knows of it: a link its plugin says nothing of matches `<kind>:` only by its key, and words only by its label.
The fields of the kinds the app ships plugins for are with each plugin ([Plugins the app ships](shipped-plugins.md)).
A kind and its fields are named by the plugin's full name and the kind's own id, so two plugins never share a name; one written bare, as `pr.state:` was before, is a problem that says the full name.

## The pills and the date presets

Each pill writes its term into the field: open `is:working`, live `is:running`, worktree `is:worktree`, siblings `is:sibling`, folder gone `is:gone`, and a pill per kind of link and per plugin's session field that gives one, writing its `has:` or `is:` value, such as noted `has:claude-ui/notes/note`, pinned `is:claude-ui/pins/pinned` and set aside `is:claude-ui/set-aside/set-aside`.
A pill shows on while its term is in every part of the query, and pressing it adds its term to every part, or takes it out of every part, so on `is:running OR is:gone` the worktree pill gives `is:running is:worktree OR is:gone is:worktree`.
The date presets write `active:today`, `active:>=today-7d` and `active:>=today-30d`, and Custom writes the days you pick on the calendar.
There is no Finished pill: the finished sessions are the Finished view, picked from the view menu.

## When a query does not read

A term the field cannot read, such as `is:work` on the way to `is:worktree`, is underlined, with why under the field, and the list is dimmed while it keeps showing what the last query that read showed.
With the panel shut, the query's chip turns red and says why on hover.
A query left that does not read shows nothing at the next launch until it does.

A term naming something of a plugin that is switched off, or otherwise not in force, is no mistake: it holds of no session, so `has:acme/tickets/ticket` finds none and its `-` every one, and a quieter line under the field says which plugin is not in force and why; a view's section naming one says so under its heading.
