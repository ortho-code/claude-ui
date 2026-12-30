# Upgrading

What you have to DO when moving between versions.
Most releases need nothing and are not listed here — an absent version is one you can install straight over the last.

For what actually changed in each release, see [CHANGELOG.md](CHANGELOG.md).

## Unreleased

The tabs are now the plugin `claude-ui/tabs`: `is:working` is `is:claude-ui/tabs/open`, and the setting `leaveButton` is its option `button`; your open tabs, the tab each project returns to and the bar's fold moved into it, all at the first launch, with the name in `settings.json` and the filter you left typed.
Only if a view file of yours in `views/` names `is:working` in its `query`: write `is:claude-ui/tabs/open` there.
Until you do, the view menu and Settings name the view's problem.

PRs now come from plugins the app ships, and what they add is named by the plugin's full name: `has:pr` is `has:claude-ui/pull-requests/pr`, `pr:own` is `claude-ui/pull-requests/pr:own`, `pr.state:merged` is `claude-ui/pull-requests/pr.state:merged`, the needs-you type `pr.approved` is `claude-ui/pull-requests/pr.approved` and the category `ready-to-merge` is `claude-ui/pull-requests/ready-to-merge`.
The app's own words stay as they were, such as `is:running` and `needs:back-to-work`.
What the app keeps itself moves on its own at the first launch: `views`, `needsYou`, `looks` and `strength` in `settings.json`, the marks it holds, and the filter you left typed.

Only if a view file of yours in `views/` names PRs, one of their fields, or a needs-you type or category of theirs in its `query`, or `pr` in a section's `hides`: write the full name there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name, and a `hides`' lists the marks there are, by their full names.

Only if a list panel of yours reads a reason's `type` or `category` from the sessions file: a plugin's are full names now, such as `claude-ui/pull-requests/pr.approved` and `claude-ui/set-aside/reminder`.

Only if a list panel of yours gives a row's `session` a `pr`: write `"link": { "kind": "claude-ui/pull-requests/pr", "url": "https://github.com/acme/app/pull/1" }` in its place.
Until you do, `pr` still works until a later release, and the panel says so under it.

Notes are now the plugin `claude-ui/notes`, which the app ships: `has:note` is `has:claude-ui/notes/note`, and the note's mark is `claude-ui/notes/note` in a section's `hides`.
What the app keeps itself moves on its own at the first launch: your notes, `views` and `needsYou` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/` names `has:note` in its `query` or `note` in a section's `hides`: write `has:claude-ui/notes/note` and `claude-ui/notes/note` there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the notes plugin is in use, and a `hides`' lists the marks there are, by their full names.

Pins are now the plugin `claude-ui/pins`, which the app ships: `is:pinned` is `is:claude-ui/pins/pinned`, and the star's mark is `claude-ui/pins/pin` in a section's `hides`.
What the app keeps itself moves on its own at the first launch: your pins, `views` and `needsYou` in `settings.json`, and the filter you left typed.
Everything no longer puts pinned sessions first; Unfinished does.

Only if a view file of yours in `views/` names `is:pinned` in its `query` or `pin` in a section's `hides`: write `is:claude-ui/pins/pinned` and `claude-ui/pins/pin` there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the pins plugin is in use, and a `hides`' lists the marks there are, by their full names.

Only if a view file of yours in `views/` is by project and should keep pinned sessions first: add `"floats": "is:claude-ui/pins/pinned"` to it, since the list no longer floats pins in every view by project.
Without it, its pinned sessions sit where they sort.

The history is now the plugin `claude-ui/history`, which the app ships, and the older-copy mark on a session's row is `claude-ui/history/older-copy` in a section's `hides`.
What the app keeps itself moves on its own at the first launch: your history pins, and `views` in `settings.json`.

Only if a view file of yours in `views/` names `superseded` in a section's `hides`: write `claude-ui/history/older-copy` there.
Until you do, the view menu and Settings name the view's problem, which lists the marks there are, a plugin's by its full name.

Set aside is now the plugin `claude-ui/set-aside`, which the app ships: `is:set-aside` is `is:claude-ui/set-aside/set-aside`, `due:` is `claude-ui/set-aside/due:`, the sort `due` is `claude-ui/set-aside/due`, the bookmark in a section's `hides` is `claude-ui/set-aside/set-aside`, and the reminder's needs-you type `app.reminder` is `claude-ui/set-aside/reminder`.
Its four settings are now its options under `plugins` › `claude-ui/set-aside`: `setAsideRunning` is `running`, `setAsideNews` is `news`, `setAside` is `choices` and `setAsideTime` is `time`.
What the app keeps itself moves on its own at the first launch: your sessions set aside and their reminders, those four settings, `views`, `needsYou`, `looks` and `strength` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/` names `is:set-aside` or `due:` in a query, the sort `due`, or `set-aside` in a section's `hides`: write the full names there.
Until you do, the view menu and Settings name the view's problem: a query's names the full name while the set-aside plugin is in use, and a sort's and a `hides`' list the sorts and the marks there are, by their full names.

Only if a script of yours reads `setAside` in the app's `meta.json`: the app no longer writes it, and keeps what was there at the move as it was; read the plugin's part beside each session in `plugin-sessions/claude-ui/set-aside.json` beside the app's data instead, `sessions` by session id, each `{ "due", "at", "holds" }`.
A list panel's sessions file still gives each session's `setAside`, from the plugin while it is in use, until the next version of that file.

Your own groups are now the plugin `claude-ui/groups`, which the app ships: `group:` is `claude-ui/groups/group:`.
What the app keeps itself moves on its own at the first launch: your groups and which group each session is in, `views` in `settings.json`, and the filter you left typed.

Only if a view file of yours in `views/` names `group:` in a query: write `claude-ui/groups/group:` there.
Until you do, the view menu and Settings name the view's problem, which names the full name.

Only if a script of yours reads `groups` or `groupOf` in the app's `meta.json`: the app no longer writes them, and keeps what was there at the move as it was; read the groups plugin's data instead, `plugin-sessions/claude-ui/groups.json` beside the app's data.
A list panel's sessions file still gives each session's `group`, from the grouping drawn.

Only if your layout file gives the session list a `view`: write `"view": "claude-ui/views/unfinished"` where it says `"view": "grouped"`.
The list now shows views, and Grouped is the Unfinished view; it shows Unfinished for `grouped` meanwhile, with a note on the panel asking for the change.
A pick you made on the list itself carries over on its own.

Only if your layout file or `settings.json` names the view `everything`: write `claude-ui/views/unfinished` there to keep the list you had.
The view `everything` now holds every session, finished ones among them, and the view that was Everything is Unfinished; a change to `everything` in `settings.json`'s `views` now changes the new view, so move it to `claude-ui/views/unfinished`.
A pick of Everything on a list that starts on another view, by its `view` or its `views`, now shows every session too; pick Unfinished for the list you had.
On any other list that pick was never kept, and the list starts on Unfinished.

Only if your layout file names the view `now`, `recent` or `finished`: write `claude-ui/views/now`, `claude-ui/views/recent` or `claude-ui/views/finished` there.
The old names still work until a later release, and a note on the panel asks for the change.

Only if a view file of your own in `views/` has the id `unfinished`: give it another, since `unfinished` named in a layout, or kept as the list's pick, is now read as the Unfinished the app ships.

Only if your layout file has an entry of type `editor`: take it out, and the group or column holding only it.
The Editor no longer docks, so the entry places nothing, and a note under the window names it until it is gone; a later release will name it as a type there is not.

Only if your layout file has an entry of type `explorer`: write `claude-ui/explorer/explorer` there.
The Explorer is a plugin the app ships now; this release still reads `explorer` as it, and a note under the window says so until the entry is renamed.

Only if a panel type of yours reads the sessions file's `prs`, or a reason's `pr`: read a session's PRs from `links` instead, its links of kind `claude-ui/pull-requests/pr`, and a reason's PR from its `link`, whose `key` is now `github.com/owner/name#7` in lower case.
A link has other fields than a PR had: its page is `opens.url`, its repository and number are in `key`, its name is `label`, and what GitHub says of it is in `facts`, such as `{ "state": ["open", "approved"] }` ([Panel types](docs/panel-types.md)).
The sessions file no longer holds `prs`, and a reason no longer holds `pr`.

Keep and the Review view are gone, and so is `kept:` in a query.
Only if a view of yours, your layout or `settings.json` names `review`, or a query of yours names `kept:`: take it out, or write a Review of your own, a plugin of your own with this view in its `views`, such as `plugins/acme/mine/views/review.jsonc`.

```jsonc
{
  "id": "review",
  "name": "Review",
  "query": "-is:claude-ui/tabs/open -is:finished -is:claude-ui/set-aside/set-aside",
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
