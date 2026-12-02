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

## To 0.2.0, on macOS only

Delete the old Claude UI from Applications before installing this one.

The app's internal identifier changed, so macOS treats this build as a new app rather than a replacement, and you would otherwise end up with two.
Your sessions, pins and groups are not affected.

Linux upgrades normally, with the same `apt install` command as before.
