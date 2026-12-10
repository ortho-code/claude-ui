# Upgrading

What you have to DO when moving between versions.
Most releases need nothing and are not listed here — an absent version is one you can install straight over the last.

For what actually changed in each release, see [CHANGELOG.md](CHANGELOG.md).

## Unreleased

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

## To 0.2.0, on macOS only

Delete the old Claude UI from Applications before installing this one.

The app's internal identifier changed, so macOS treats this build as a new app rather than a replacement, and you would otherwise end up with two.
Your sessions, pins and groups are not affected.

Linux upgrades normally, with the same `apt install` command as before.
