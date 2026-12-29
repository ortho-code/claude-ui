# Upgrading

What you have to DO when moving between versions.
Most releases need nothing and are not listed here — an absent version is one you can install straight over the last.

For what actually changed in each release, see [CHANGELOG.md](CHANGELOG.md).

## Unreleased

The tabs are now the plugin `claude-ui/tabs`: `is:working` is `is:claude-ui/tabs/open`, and the setting `leaveButton` is its option `button`; your open tabs, the tab each project returns to and the bar's fold moved into it, all at the first launch, with the name in `settings.json` and the filter you left typed.
Only if a view file of yours in `views/`, or a plugin's view, names `is:working` in its `query`: write `is:claude-ui/tabs/open` there.
Until you do, the view menu and Settings name the view's problem.

Everything a plugin adds is now named by the plugin's full name: `has:pr` is `has:claude-ui/pull-requests/pr`, `pr:own` is `claude-ui/pull-requests/pr:own`, `pr.state:merged` is `claude-ui/pull-requests/pr.state:merged`, `has:artifact` is `has:claude-ui/artifacts/artifact`, the needs-you type `pr.approved` is `claude-ui/pull-requests/pr.approved` and the category `ready-to-merge` is `claude-ui/pull-requests/ready-to-merge`.
The app's own words stay as they were, such as `is:running` and `needs:back-to-work`.
What the app keeps itself moves on its own at the first launch: `sessionActions`, `views`, `needsYou`, `looks` and `strength` in `settings.json`, the marks it holds, and the filter you left typed.

Only if a view file of yours in `views/`, or a plugin's view, names a plugin's kind, one of its fields, a needs-you type or category in its `query`, or a kind's mark in a section's `hides`: write the full name there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name, and a `hides`' lists the marks there are, by their full names.

Only if you have a plugin of your own: in its `plugin.json`, write the full name wherever it names a kind, in `adds` and in a standing rule's `when`, or a needs-you type, in a standing rule's `type`; and in its needs-you files in `of`, `when` and `from`, and in `category` for a category of a plugin's; leave each `id` as it is, since a file names what it declares by its own id.
Until you do, the plugin is left out, and Settings › Plugins and the log name each bare name in its `plugin.json` with the full one to write; a needs-you file naming one is left out on its own, and the log names it the same way.

Only if you have a plugin of your own: in its `plugin.json`, write `"format": 1` where it says `"version": 1`, and give `version` the plugin's own version, such as `"version": "1.0.0"`.
Until you do, the plugin is left out, and Settings › Plugins and the log say both changes.

Only if a plugin of yours has window code: write `"api": 1` in its `window` where it names a minor, such as `"1.11"`, and check the names it uses against [Window code](docs/plugins.md#window-code), since several were renamed or moved.
While it names such a minor, the plugin is left out, and Settings › Plugins and the log say it needs a later version of the app; one that names `1` loads, and fails where it uses a name that is gone.

Only if a plugin of yours is switched off: look at its block in Settings › Plugins before you switch it on again, which says what is wrong with its `plugin.json`, if anything.
While it is off, nothing else says so: the log does not name it, and the section has no mark.

Only if a plugin of yours has a links script: print `"format": 1` where it prints `"version": 1`, and read `format` where it reads `version` of the records it is handed.
Until it prints `format`, the app refuses what it prints, the links from its last good run stay, and the log says what to print.

Only if a plugin of yours has a links script: it is handed each held link's `kind` as its full name, such as `acme/tickets/ticket`, so compare it with that; and write the full name in a printed link's `kind` and in `known`, or the app refuses the run's output and the log says why.

Only if a list panel of yours reads the sessions file, or its rows hold a session to a link: each link's `kind`, and a plugin's reason's `type`, `category` and `link.kind` there, are full names now; write a row's `link.kind` in full too, or the panel names the row's mistake.

Only if a list panel of yours gives a row's `session` a `pr`: write `"link": { "kind": "claude-ui/pull-requests/pr", "url": "https://github.com/acme/app/pull/1" }` in its place.
Until you do, `pr` still works until a later release, and the panel says so under it.

Only if a stylesheet or a check of yours finds a kind's mark by its class: it is `<vendor>--<name>--<id>-badge` now, such as `claude-ui--pull-requests--pr-badge`.

Notes are now the plugin `claude-ui/notes`, which the app ships: `has:note` is `has:claude-ui/notes/note`, and the note's mark is `claude-ui/notes/note` in a section's `hides`, and so is Add note… in `sessionActions`.
What the app keeps itself moves on its own at the first launch: your notes, `views`, `needsYou` and `sessionActions` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/`, or a plugin's view, names `has:note` in its `query` or `note` in a section's `hides`: write `has:claude-ui/notes/note` and `claude-ui/notes/note` there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the notes plugin is in use, and a `hides`' lists the marks there are, by their full names.

Pins are now the plugin `claude-ui/pins`, which the app ships: `is:pinned` is `is:claude-ui/pins/pinned`, and the star's mark is `claude-ui/pins/pin` in a section's `hides`, and so is Pin in list in `sessionActions`.
What the app keeps itself moves on its own at the first launch: your pins, `views`, `needsYou` and `sessionActions` in `settings.json`, and the filter you left typed.
Everything no longer puts pinned sessions first; Unfinished does.

Only if a view file of yours in `views/`, or a plugin's view, names `is:pinned` in its `query` or `pin` in a section's `hides`: write `is:claude-ui/pins/pinned` and `claude-ui/pins/pin` there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the pins plugin is in use, and a `hides`' lists the marks there are, by their full names.

Only if a view file of yours in `views/`, or a plugin's view, is by project and should keep pinned sessions first: add `"floats": "is:claude-ui/pins/pinned"` to it, since the list no longer floats pins in every view by project.
Without it, its pinned sessions sit where they sort.

The history is now the plugin `claude-ui/history`, which the app ships, and the older-copy mark on a session's row is `claude-ui/history/older-copy` in a section's `hides`.
What the app keeps itself moves on its own at the first launch: your history pins, and `views` in `settings.json`.

Only if a view file of yours in `views/`, or a plugin's view, names `superseded` in a section's `hides`: write `claude-ui/history/older-copy` there.
Until you do, the view menu and Settings name the view's problem, which lists the marks there are, a plugin's by its full name.

Set aside is now the plugin `claude-ui/set-aside`, which the app ships: `is:set-aside` is `is:claude-ui/set-aside/set-aside`, `due:` is `claude-ui/set-aside/due:`, the sort `due` is `claude-ui/set-aside/due`, the bookmark in a section's `hides` is `claude-ui/set-aside/set-aside`, the reminder's needs-you type `app.reminder` is `claude-ui/set-aside/reminder`, and Set aside… and Clear set aside in `sessionActions` are `claude-ui/set-aside/set-aside` and `claude-ui/set-aside/clear`.
Its four settings are now its options under `plugins` › `claude-ui/set-aside`: `setAsideRunning` is `running`, `setAsideNews` is `news`, `setAside` is `choices` and `setAsideTime` is `time`.
What the app keeps itself moves on its own at the first launch: your sessions set aside and their reminders, those four settings, `views`, `needsYou`, `looks`, `strength` and `sessionActions` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/`, or a plugin's view, names `is:set-aside` or `due:` in a query, the sort `due`, or `set-aside` in a section's `hides`: write the full names there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the set-aside plugin is in use, and a sort's and a `hides`' list the sorts and the marks there are, by their full names.

Only if a script of yours reads `setAside` in the app's `meta.json`: the app no longer writes it, and keeps what was there at the move as it was; read the plugin's part beside each session in `plugin-sessions/claude-ui/set-aside.json` beside the app's data instead, `sessions` by session id, each `{ "due", "at", "holds" }`.
A list panel's sessions file still gives each session's `setAside`, from the plugin while it is in use, until the next version of that file.

Your own groups are now the plugin `claude-ui/groups`, which the app ships: `group:` is `claude-ui/groups/group:`, and Move to group in `sessionActions` is `claude-ui/groups/move`.
What the app keeps itself moves on its own at the first launch: your groups and which group each session is in, `sessionActions` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/`, or a plugin's view, names `group:` in a query: write `claude-ui/groups/group:` there.
Until you do, the view menu and Settings name the view's problem, which names the full name.

Only if a script of yours reads `groups` or `groupOf` in the app's `meta.json`: the app no longer writes them, and keeps what was there at the move as it was; read the groups plugin's data instead, `plugin-sessions/claude-ui/groups.json` in the config folder.
A list panel's sessions file still gives each session's `group`, from the grouping drawn.

Only if a stylesheet or a check of yours finds the note's mark by its class: it is `claude-ui--notes--note-badge` now.

Only if a stylesheet or a check of yours finds the bookmark by its class, `set-aside-badge` or `set-aside-mark`: it is `claude-ui--set-aside--set-aside-badge` now.

Only if your layout file gives the session list a `view`: write `"view": "unfinished"` where it says `"view": "grouped"`.
The list now shows views, and Grouped is the Unfinished view; it shows Unfinished for `grouped` meanwhile, with a note on the panel asking for the change.
A pick you made on the list itself carries over on its own.

Only if your layout file or `settings.json` names the view `everything`: write `unfinished` there to keep the list you had.
The view `everything` now holds every session, finished ones among them, and the view that was Everything is Unfinished; a change to `everything` in `settings.json`'s `views` now changes the new view, so move it to `unfinished`.
A pick of Everything you made on the list itself now shows every session too; pick Unfinished for the list you had.
A view file of your own with the id `unfinished` is now left out, since the app ships that id: give it another.

Only if you have a plugin of your own in `plugins/`: move its folder into a folder of its vendor, such as `plugins/todo/` to `plugins/acme/todo/`, and name it `acme/todo` wherever you named it, in another plugin's `requires` and in `plugins` in `settings.json`.
A plugin folder straight in `plugins/` is no longer read, and Settings › Plugins says where it goes; the vendor `claude-ui` is the app's, so a folder of that name of yours is not read either.
To keep what such a plugin kept between runs, move its folder in `plugin-data/` beside the app's data the same way, such as `plugin-data/todo/` to `plugin-data/acme/todo/`.

Only if `plugins` in `settings.json` names `artifacts`: write `claude-ui/artifacts` there; Settings › Plugins lists the old name as one no plugin has.

Only if your layout file has an entry of type `editor`: take it out, and the group or column holding only it.
The Editor no longer docks, so the entry places nothing, and a note under the window names it until it is gone; a later release will name it as a type there is not.

Only if your layout file has an entry of type `explorer`: write `claude-ui/explorer/explorer` there.
The Explorer is a plugin the app ships now; this release still reads `explorer` as it, and a note under the window says so until the entry is renamed.

Only if a panel type of yours reads the sessions file's `prs`, or a reason's `pr`: read a session's PRs from `links` instead, its links of kind `pr`, and a reason's PR from its `link`, whose `key` is now `github.com/owner/name#7` in lower case.
The sessions file no longer holds `prs`, and a reason no longer holds `pr`.

Keep and the Review view are gone, and so is `kept:` in a query.
Only if a view of yours, your layout or `settings.json` names `claude-ui/views/review` or `review`, or a query of yours names `kept:`: take it out, or write a Review of your own, a plugin of your own with this view in its `views`, such as `plugins/acme/mine/views/review.jsonc`.

```jsonc
{
  "id": "review",
  "name": "Review",
  "query": "-is:working -is:finished -is:claude-ui/set-aside/set-aside",
  "sections": [
    { "id": "ready", "name": "Ready to finish", "query": "is:ready-to-finish", "sort": "activity-oldest", "lines": "time" },
    { "id": "untouched", "name": "Untouched 30+ days", "query": "active:<today-30d", "sort": "activity-oldest", "lines": "time" }
  ]
}
```

Until you do, the app says where it is named that no view has that id, and a query naming `kept:` says there is no such field.

## To 0.2.0, on macOS only

Delete the old Claude UI from Applications before installing this one.

The app's internal identifier changed, so macOS treats this build as a new app rather than a replacement, and you would otherwise end up with two.
Your sessions, pins and groups are not affected.

Linux upgrades normally, with the same `apt install` command as before.
