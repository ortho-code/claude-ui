# Changelog

What changed in each release, for people running a build rather than the source.
The version you are running is in the window title.

Entries are grouped as Added, Changed and Fixed, following [Keep a Changelog](https://keepachangelog.com).
Anything you have to DO when upgrading is in [UPGRADING.md](UPGRADING.md) instead, so this file stays a list of what changed.

## Unreleased

### Added

- Under WSL, every menu of the app's with Copy path also offers Copy Windows path, which copies the path in the form a Windows program opens, such as `\\wsl.localhost\Ubuntu\home\you\project`.
- The Explorer can list This session: every file the session read or changed with claude's file tools, also outside the project, grouped by the checkouts it shows, the scratchpad and other folders.
  A file changed through a shell command is not listed.
- Sessions about one thing can be one piece of work: Make parent in a session's menu makes it the parent, shown with a hub on its row and tab, and Attach to a parent puts another session under it, in its group.
  Pieces of work come with a plugin the app ships, `claude-ui/parents` ([its changelog](bundled/plugins/claude-ui/parents/CHANGELOG.md)).
  A `/clear` or a fork joins the work of the session it came from, and `is:claude-ui/parents/parent` and `is:claude-ui/parents/child` find them.
- In Unfinished and Everything a parent's children sit indented under it, and a press on its hub folds them away.
  A child's row and tab carry a mark naming its parent, in every view.
- New session from here, in the menu of a session not finished, starts a session under the same parent, making the session a parent first where it is not in a piece of work yet.
- Finishing a parent finishes the sessions under it too, after a question that names them, which the parents plugin's option `ask` in Settings can turn off; making the parent unfinished brings them back.
  Its finished children show as a "Finished N" line under it in Unfinished.
- A button beside the view menu shows the view on show in a card beside the list: its query, how it groups and sorts or each of its sections, where it comes from, and your filter under it.
  It shows why a filter finds nothing in a view, such as `is:finished` on Unfinished.
- The drawer the history and the Editor open in has a Full screen button in its head, which puts it over the whole window as a panel's full screen does, until you press it again, close the drawer, or go to another panel.
- The Explorer can list All files: every file and folder of the checkouts it shows, a folder read when you open it, with what git ignores greyed.
  A changed file wears its letter, and a folder holding one a dot.
- Plugins of your own, a folder each in `plugins/` in the config folder, add kinds of link to the sessions, such as the items of a todo list that name them: a mark on the row, a list, an item in the session's options, a pill and a `has:` value, each link opening a page or a file in the Editor at its line.
  [Plugins of your own](docs/plugins.md) is the contract a plugin is written against.
  Its scripts are JavaScript, run on the app's own Node, so no Node need be installed.
- `plugins` in `settings.json` switches a plugin off by its name, the plugins the app ships included, and Settings has a Plugins section with a switch for each.
- A panel's icon can be `artifact`.
- A plugin can add needs-you types for its own kinds of link, files its `plugin.json` lists in `needsYou`, which `needsYou` in `settings.json` changes by their id like the app's.
- A plugin can declare options of its own, as a panel type does, which `plugins` in `settings.json` gives under its name and its script gets as variables.
  A panel type's and a plugin's options can also be `on-off` or a `number`, and can have a default, and a list option's field can be a `number` too.
  Settings › Plugins lists each plugin in use that has an on-off option, with a switch for each.
- A plugin can say `focus` in its `links`, and it runs again when an app window gains focus once that long has passed since its last good run.
- A panel row's `session` action can name a `link` of a plugin's kind, which holds the new session to it, and the plugins of that kind are handed it to show among the session's links.
- Settings › Plugins lists each plugin that is not working, and why, and marks its section while it lists any.
- The sessions file a panel's script is given holds each session's `links` of the plugins' kinds, with what their plugin last told of them.
- A kind in a plugin's `plugin.json` can declare `page`: the hosts a page its links open in the Editor may load scripts, stylesheets and fonts from.
  Without it, such a page loads from its own folder alone.
- A plugin can carry panel types, each a folder its `plugin.json` lists in `panels`, which the layout places as `<vendor>/<plugin>/<folder>`, such as `acme/todo/todo`.
  A panel of a plugin switched off says so where it would be.
- A plugin can carry views of the session list, each a file its `plugin.json` lists in `views`, named after the plugin, such as `acme/todo/due`.
  A panel naming a view of a plugin switched off says so.
- A panel type can be of kind `command`: its script's output shows as a `command` panel's does, so a plugin can carry such a panel with its title, icon, interval and options.
- A plugin can carry needs-you categories of its own, listed in `needsYou` beside its types, placed among the app's by their order; any plugin's type may file under one, and `needsYou`, `looks` and `strength` in `settings.json` name it by its id.
- `views` in `settings.json` changes a plugin's view by its full id, such as `{ "acme/todo/due": { "name": "Soon" } }`, as it changes the app's.
- A view's section can say `"counts": true`, and a `session-view` panel showing that view counts its rows on its icon and beside its title, as Now counts Needs you.
- A plugin can carry code of its own: in the window, which opens files and pages, draws its panels with the app's components and tokens and its own, and holds things in the drawer, and on the app's Node, which its window code calls.
  `openers` in `settings.json` names the plugin that opens a file or a page where more than one does.
  Its window code can open windows of its own, and talk to itself across them.
  A window with plugins' window code in it that stops responding offers a restart without it.
- A plugin's window code can follow a checkout's changes through `app.checkouts`, which the app reads once for every plugin following them, whoever asked.
- A plugin's window code can add items to a session's menu, on its row, its tab and a panel's row alike, in the place among the app's items it names, through `app.actions`.
  Its manifest can ask for its window code to load as the window starts (`"start": true` in `window`), and `app.look.copyText` copies to the clipboard as the app's own copies do.
- `sessionActions` in `settings.json` reshapes a session's menu on every surface: its places in your order, a place of your own, items moved, reordered and hidden.
  An item you do not name stays where it was, so a plugin's new action still shows, and Settings names a name that matches no item.
- A plugin's window code can keep data of its own beside each session through `app.sessionData`, which the app keeps for it and hands it at once.
  A session's part goes when the app deletes the session, also while the plugin is switched off, and otherwise at the plugin's next write once the session is gone.
- A plugin can declare `is:` and `has:` values of its own over that data, named by its full name, which free words can search and a pill under Marks can write, in its manifest's `sessionFields`.
- A plugin's window code can ask for a text in the app's own prompt, `app.look.promptText`, of one line or several.
- A plugin's window code can mark a session through `app.marks`, on its row, its tab and a panel's row naming it, with a line in its row's tooltip and its menu's header, and a section's `hides` takes the mark off by its full name.
- A view without sections can name `floats`, a query whose rows come first in each group of the session list, or in the whole list where it is flat, as in a panel showing the view.
- A plugin's mark can be a button at the end of a session's row, before its menu, with `at: "end"`, and what it says of a session can name its own icon, such as `star-filled` where the mark's own is `star`, two icons new to the app's set.
- A plugin's window code can read a session's older copies, hear when the transcript of the session on show may have grown, and show a session's tab without starting claude.
  It can also give, through `app.transcriptReader`, a view of the session on show in the terminal area of a plugin's own, in place of the history where `claude-ui/history` is switched off.
- A plugin's window code can open a link it draws as a link claude prints in its terminal opens, and read whether a session is finished, and a panel or a mark can wear the `copy` icon.
- Settings › Plugins draws a plugin's options that are one of a few, a text or a list of texts, beside its switches, and a plugin's window code reads its own options through `app.options`.
- A plugin's window code hears a prompt you typed in a session and a finish, whose Undo calls back what it answered, and a plugin can name in `recommends` the plugins it uses while they are in use, reading what they offer with `app.recommended`.
- A plugin with window code can declare needs-you types of its own that no link marks, mark and settle them through `app.needsYou`, and hold a session's needs-you reasons back by a moment or wholly, as setting a session aside does, through `holds` in its manifest.
- A plugin can declare a session field of kind `moment`, a field of the query of its own read as `active:` is, and a sort over its fields, which a view's section names by its full name and which sorts by activity while the plugin is switched off, saying so; a plugin's mark can add a line among a row's states.
- A plugin's action can act on several sessions at once, as a button in the bar of selecting several and on a close's toast for the sessions it closed, and a plugin's window code can stop sessions under one toast whose Undo starts them again.
- A plugin's window code can draw the app's calendar, read every part it keeps beside the sessions at once, and note what it decided of sessions in the usage record, and an item it adds to the bar of selecting several can answer whether it went ahead, so one called off unticks nothing.
- A plugin's window code can keep data of its own that belongs to no session, start a session from another, hear a session go on from another (by a fork, a `/clear` or a start), and hear a delete.
- A plugin's item in a session's menu or the bar of selecting several can open a submenu, and a plugin can add items to a project heading's menu.
- A plugin can declare a grouping of sessions, which the session list and the tab bar draw in place of your own groups while the setting `grouping` names it.
- A plugin can declare a nesting of sessions under a head, which a view that nests draws in place of your pieces of work while the setting `nesting` names it, and a view says it nests with `nest`.
- A plugin can widen a finish by more sessions, with a question of its own, and an unfinish by the sessions it brings back.
- A plugin's window code can read the sessions held in the terminal area, each session's status, whether its dot shows it read, its project, siblings and worktree, the strongest of several sessions that asks for you, the projects and the groups drawn, hear when they change, and draw a session's dot and the marks its tab carries as the app draws them.
- A plugin's window code can put a bar of its own in the strip above the terminal, beside the tab bar, drawn with the app's tab, its drag, its fold and its dot and mark for a gone project, open a session, press its tab's button for a choice of its own, list its menu, and show a session or a project in the list, as the tab bar does.
- A plugin's bar can keep its own order of the sessions held, by a key of each one's run that `/clear` and claude's own `/resume` keep, tell whether the keyboard is in the terminal of the session on show, and build the mark a stop claude has not left is said in, as the tab bar does.
- A plugin's window code can hold sessions in the terminal area, cold until something starts them, and answer which session a switch to a project selects where none runs there, as the tabs do, and tell whether the app is quitting.
- A plugin's window code can read and press a session's leave items as its menu builds them, and hear the sessions an Undo puts back in the terminal area.
- A plugin's mark can be drawn as the edge of a session's row in the list, `at: "edge"`.
- A plugin's window code can close the tabs of several sessions at once, as the bar of selecting several does.
- A plugin's item in a session's menu or the bar of selecting several can name the items it goes before, `before`.
- **Load again**, beside a plugin with window code in Settings › Plugins and on the line saying what went wrong in it, loads a plugin's newest code without a restart, one stopped after throwing twice included.
  Saving its window code no longer loads it by itself.
- Settings › Plugins shows each plugin in a block of its own, in order of title and with its name, such as `claude-ui/tabs`, and with what is wrong with its window code in red under its name and a dot beside Plugins in the list of sections.
  What `settings.json` holds of the plugins is behind the i beside the section's first line.
- A plugin's error line goes once the plugin loads well, and a plugin's window code can take back a problem it said.
- A command, `claude-ui`, works in every session the app starts: `claude-ui plugin list`, `status`, `reload`, `on` and `off`, so claude can load a plugin it is writing again and read what went wrong ([The `claude-ui` command](docs/commands.md)).
- A plugin's window code can read every session, why each needs you and its links, open one with a first prompt, start one with a name, a first prompt and a group, start one in a worktree, fork and finish one, list a session's menu for a panel's row, and select a project, each as the app does it.
- A plugin can write to the app's log: its window code through `app.log`, and its links script by what it writes on stderr.
- A plugin's window code and its stylesheets can show images from the plugin's own folder.
- A plugin's `plugin.json` gives the plugin's own `version`, and can say what the plugin does (`description`) and who made it (`author`); the number of the file's shape is its `format` (UPGRADING.md).

### Changed

- A session row and a list panel's row act only from their title and the lines under it, and the title underlines while the pointer is there.
  A mark that only shows something, such as the set-aside mark, and the room around them no longer open the row, and a drag across a title selects its words.
- A tab selects only from its name, which underlines while the pointer is there; its dot, its marks and the rest of the tab outside its name, its menu and its button no longer select it.
  A middle-click and a right-click still work anywhere on the tab.
- A list panel's section heading, such as Due in the todo panel, stays at the top of the panel while its rows scroll under it, as a section heading in the session list does.
- The Explorer keeps its look per session: what it lists, its question, Files only read and what you folded or opened, so the main checkout open beside one session can stay folded beside a session in a worktree.
  A session opened again later, also after a restart, comes back as you left it.
- Switching tabs shows the Explorer's list for a session read earlier at once and reads it again behind it; otherwise the list stays empty until its read lands, rather than showing the other session's files.
  The Explorer also reads a session's other checkouts at the same time as the one it looks in, rather than after it.
- The view that held the sessions you have not finished is called Unfinished, and a list that started on it still does; Everything now holds every session, finished ones among them, so a filter there reaches any session.
  If your layout or `settings.json` names `everything`, see [UPGRADING.md](UPGRADING.md).
- A pick in the Explorer's question menu over the list leaves a checkout set to a question of its own from its ⋮ as it is, beside every session, where it put every checkout back on the panel's question; Follow the panel in the checkout's ⋮ puts it back.
  The menu over the list always names the panel's question, rather than Mixed.
- A click on a tab, a toast, a sibling, a link to a session in a list panel, or Open in a panel row's menu no longer scrolls the session list to the session's row or unfolds its group, so the list stays where you left it within the project.
  Show in list, or a click on the tab on show while you type in it, still finds the row.
- A session started in another project than the one on show, a fork or a worktree session included, and an older copy read from one, shows that project, where it switched the list to All.
- The window opens at once rather than after every session has been read, which took most of a minute with hundreds of sessions; the session list and the terminal area say "Reading sessions…" until the read lands.
- A restart reads again only the sessions that changed since the last run, rather than all of them; the first start after an update may read them all again.
- Reading every session, as the first start after an update may, takes less than half the memory it did.
- A folder in the Explorer's tree reads in the colour of the files, no longer greyed; under All files, what git ignores is greyed.
- A file moved to a window of its own goes into an Editor window with tabs, which holds files of any session and closes once its last tab does; a tab's menu moves a file to a new window, to another window, or back to the main window, and dragging a tab out of its window onto another one does the same.
  While the Editor is out of sight, its drawer closed, a file you open goes to the window you last used, unless the Editor has it open already, and a file a window holds always opens there.
- An entry of `needsYou` or `views` in `settings.json` with a mistake is left out on its own, and Settings names it, while your other entries are used; one mistake no longer set aside all of them.
- A plugin is named by its vendor and its own name, such as `acme/todo`, and sits in `plugins/<vendor>/<name>/`; the plugins the app ships are `claude-ui/…`.
  A plugin folder straight in `plugins/` is no longer read (UPGRADING.md).
- PRs and artifacts come from three plugins the app ships, `claude-ui/pull-requests`, `claude-ui/github` and `claude-ui/artifacts`, which `plugins` in `settings.json` can switch off like any other, each with its own changelog: [pull-requests](bundled/plugins/claude-ui/pull-requests/CHANGELOG.md), [github](bundled/plugins/claude-ui/github/CHANGELOG.md) and [artifacts](bundled/plugins/claude-ui/artifacts/CHANGELOG.md).
  `prStatus` and `approvals` in `settings.json` are now the github plugin's options `ask` and `approvals`, moved there on their own, and asking GitHub is a switch in Settings › Plugins, where the Version control section was.
- A session's marks, its options and the pills list each plugin's kinds in the order the plugins are read.
- A panel row's `session` can name any http or https page as its `pr`, where only a GitHub pull request page was accepted; the github plugin shows a GitHub one.
  `pr` is deprecated: it still works, under a note in the panel, until a later release, and `link` takes its place (UPGRADING.md).
- The sessions file a panel's script is given no longer holds `prs`, and a reason names its `link` in place of `pr` (UPGRADING.md).
- The query help's examples use only fields the app always has, and a field of a kind of link says it also takes a link's name, where it gave a PR's form for every kind.
- The comments a new `settings.json` is written with give no PR as an example: `needsYou` names a category, and says a type of a kind of link takes the roles its kind has.
- `panel-types/` is deprecated: its types still work, under a note naming them, until a later release stops reading it.
  [Moving a type into a plugin](docs/panel-types.md#moving-a-type-into-a-plugin) says how to move one.
- `views/` is deprecated: its views still work, under a note on the session list naming them, until a later release stops reading it.
  A view of your own goes in a plugin of your own, and the view menu's Open views folder is now Open plugins folder.
- A `command` panel's `script`, and with it `scripts/`, is deprecated: it still runs, under a note saying what to give instead, until a later release removes it.
  A script of the config folder goes in a plugin as a panel type of kind `command`, and one elsewhere becomes a `command` line such as `"command": "~/bin/status.sh"`.
- A `session-view` panel without a title of its own is titled by its view's name, such as Pinned, rather than its id.
- Settings' Needs you and Appearance sections leave out a needs-you category no type can mark with, such as one only a plugin you switched off fills, unless `needsYou` changes it.
- The needs-you category Ready to merge comes with the pull-requests plugin, so Settings and `needs:` no longer offer it while that plugin is switched off.
- The view menu offers a plugin's views in the order its `plugin.json` lists them, after the app's and those in `views/`, the plugins by name, where they came mixed with yours by id.
- Unfinished, Recent, Finished, Review and Now come with a plugin the app ships, `claude-ui/views`, which `plugins` in `settings.json` can switch off; the app keeps Everything, now offered after them.
  A layout or `settings.json` naming one by its old id, such as `"show": "now"`, still works, with a note saying its id now, `claude-ui/views/now`; `views` in `settings.json` is renamed for you.
- The Editor no longer docks beside the terminal: it opens over the terminal area, fills the window from its Full screen button, or moves a file to a window of its own.
  A layout entry of type `editor` now places nothing and says so under the window.
- The Editor is a plugin the app ships, `claude-ui/editor`: `plugins` in `settings.json` switches it off, and a plugin of your own that `openers` names opens files in its place, a file pressed in the Explorer included.
  How it draws a diff moves to its own data folder at the first start, and nothing needs doing.
- The Explorer is a plugin the app ships, `claude-ui/explorer`: a layout places it as `claude-ui/explorer/explorer`, and `plugins` in `settings.json` switches it off.
  A layout entry of type `explorer` is still read as it for this release; [UPGRADING.md](UPGRADING.md) says how to rename it.
- A plugin's panel type takes `cwd`, the folder its panel looks in, its value checked as a `list` type's is, and its `panel.json` can declare an option of kind `choice`, with its `values`.
- The window API a plugin's window code is written against is version 1: `window.api` in its `plugin.json` says `1`, and a change that would break it will come as another version.
- Copy session id comes with a plugin the app ships, `claude-ui/copy-session-id`, which `plugins` in `settings.json` can switch off; it sits where it did in a session's menu once the plugin has loaded, as the window starts ([its changelog](bundled/plugins/claude-ui/copy-session-id/CHANGELOG.md)).
- A plugin's kinds of link and their fields are named by the plugin's full name: `has:pr` is `has:claude-ui/pull-requests/pr`, `pr.state:merged` is `claude-ui/pull-requests/pr.state:merged`, and two plugins with a kind of the same name are both read.
  What the app keeps itself, such as `sessionActions` and `views` in `settings.json`, moves at the first launch; a bare name elsewhere is a problem that says the full one, and [UPGRADING.md](UPGRADING.md) says what to change.
- A plugin's needs-you types and categories are named by the plugin's full name too: `pr.merged` is `claude-ui/pull-requests/pr.merged` and the category `ready-to-merge` is `claude-ui/pull-requests/ready-to-merge`, and a plugin's type may share its own id with one of the app's or another plugin's.
  `needsYou`, `looks` and `strength` in `settings.json`, and the reasons the app keeps, move at the first launch.
- A query naming something of a plugin that is switched off or not in use reads, finds no session for that term, and says why in a quieter line, where it was a problem that kept a view from being used.
- Notes come with a plugin the app ships, `claude-ui/notes`, which `plugins` in `settings.json` can switch off; your notes move into it at the first launch ([its changelog](bundled/plugins/claude-ui/notes/CHANGELOG.md)).
  `has:note` is `has:claude-ui/notes/note`, see [UPGRADING.md](UPGRADING.md).
- A view by project, of yours or of a plugin, puts pinned sessions first only where it names `"floats": "is:claude-ui/pins/pinned"`, and Everything no longer does, see [UPGRADING.md](UPGRADING.md).
- Pins come with a plugin the app ships, `claude-ui/pins`, which `plugins` in `settings.json` can switch off; your pins move into it at the first launch ([its changelog](bundled/plugins/claude-ui/pins/CHANGELOG.md)).
  `is:pinned` is `is:claude-ui/pins/pinned`, see [UPGRADING.md](UPGRADING.md).
- The history no longer docks beside claude: Dock and Undock are gone from its head, and it opens as a drawer over the terminal, or over the pane of a tab that is not running.
- The history comes with a plugin the app ships, `claude-ui/history`, which `plugins` in `settings.json` can switch off; your history pins move into it at the first launch ([its changelog](bundled/plugins/claude-ui/history/CHANGELOG.md)).
  The older-copy mark on a session's row is the plugin's, among the plugins' marks on the line under the session's title, and `claude-ui/history/older-copy` in a section's `hides`, see [UPGRADING.md](UPGRADING.md).
- Keep is gone from the bar of selecting several, and `kept:` from the query; the Review view is gone from the views plugin ([its changelog](bundled/plugins/claude-ui/views/CHANGELOG.md)), and [UPGRADING.md](UPGRADING.md) gives it as a view of your own.
- Set aside comes with a plugin the app ships, `claude-ui/set-aside`, which `plugins` in `settings.json` can switch off; your sessions set aside move into it at the first launch ([its changelog](bundled/plugins/claude-ui/set-aside/CHANGELOG.md)).
  `is:set-aside` is `is:claude-ui/set-aside/set-aside`, `due:` is `claude-ui/set-aside/due:`, and the reminder's needs-you type is `claude-ui/set-aside/reminder`, see [UPGRADING.md](UPGRADING.md).
- The settings of set aside are the set-aside plugin's options in Settings › Plugins, `running`, `news`, `choices` and `time`, moved there at the first launch, where a choice shows by its value, such as `stop-close`.
  A list of choices with one that does not read, or a time that is not `HH:MM`, is said under the window, and its default is used, where Settings refused to save it.
- A reminder that a set-aside day came reads "A set-aside date came", and then its moment.
- A close's message no longer says until when the sessions it closed are set aside; Set aside… there says so in its own message.
- The Set aside pill sits under Marks with the plugins' pills, and the bookmark with the plugins' marks on the line under a session's title, before the worktree mark and the clock, an icon rather than a pill.
- A plugin's items in a session's menu, the bar of selecting several and a close's message come in the order the plugin gives them, rather than by their names, so Set aside… comes before Clear set aside; `sessionActions` still rearranges the menu.
- Your own groups come with a plugin the app ships, `claude-ui/groups`, which `plugins` in `settings.json` can switch off; your groups move into it at the first launch ([its changelog](bundled/plugins/claude-ui/groups/CHANGELOG.md)).
  `group:` is `claude-ui/groups/group:`, see [UPGRADING.md](UPGRADING.md).
- Move to group sits with the plugins' items in a session's menu, and on a child of a parent it is unavailable, saying the child moves with its parent, where it used to move the child and detach it.
  Detach from parent puts a child in the group it was filed in itself, which can differ from its parent's, rather than leaving it in its parent's.
- New group… and Rename… name the project by its folder under their title, where they named it as you renamed it.
- The tabs are the plugin `claude-ui/tabs`, which you can switch off in `plugins`: the tab bar, its order and fold, Close tab and the open tabs put back at launch.
  The setting `leaveButton` is its option `button`, and your open tabs, the tab each project returns to and the fold moved into it at the first launch.
- Close tab sits after Finished in a session's menu; `sessionActions` can move it back.
- Every plugin's bar shows in the strip above the terminal, one above the other.
- `is:working` is the tabs plugin's `is:claude-ui/tabs/open`, renamed in `settings.json`, its `views` among it, and the filter you left typed at the first launch; a view file of yours names it as `UPGRADING.md` says.
  The muted edge of a session with a cold tab is that plugin's mark, gone with it.
- The filters' Working pill is the tabs plugin's, among the plugins' pills, gone with it.
- The bar of selecting several's Close tab is the tabs plugin's, after the shipped plugins' other items, gone with it.
- The session on show draws the accent edge only while its claude runs.
- Settings › Plugins has a block for every plugin, those switched off or left out included, with its version, and an i that opens what its files say of it: what it is, what it adds and who made it.
- Each plugin you changed in Settings › Plugins has a Reset of its own, and Only what differs shows just those and the ones not working.
- A crash log names the source file and line an error in the app's main process came from.

### Fixed

- A press on claude beside an open history or Editor closes it and also does what it pressed in claude, such as opening a link or starting a selection, where it used to take a second press.
  A link in claude lights under the pointer while they are open, as it does when they are closed.
- A link claude sends or writes in a reply to a file, such as `docs/guide.md#install`, opens in the Editor at that heading or line, where it said only http and https links open, or did nothing in the history.
  A link to a file that is not there says so, and so does a link in the history that is neither a file nor a web address, such as an email address.
- A `session-view` panel without `show`, with a `show` that is not text, or with an option it does not have, and an `editor` panel with any option, name the mistake in their place, where they showed Now without a usable `show` and otherwise ignored the mistake.
- A pinned heading with rounded corners, such as a group's or a list panel's section's, turns square along its top while pinned, so the rows scrolling under it no longer show in its top corners.
- In a narrow Explorer over more than one checkout, Collapse all and the jump to a checkout stay on the line of the two menus, and wrap together where they do not fit, where the jump used to drop to a line of its own.
- A checkout's row in the Explorer keeps its branch mark whole beside a question set on its own, where the question's mark covered it once the name left the branch no room, and its marks sit level with its name.
  In a wide Explorer that question follows the branch, where it sat out in the middle of the row.
- A project whose first session starts while the app runs goes to the top of the list and offers Move down and Move to bottom at once, where it offered no moves until the app was started again or a session was deleted.
- A press on a session's row in a panel such as Now, and its Reopen, for a session of another project than the one on show, goes to that project and the session's tab, where it showed the session in the terminal while the list and the tab bar stayed on the other project.
- A project folder under `~/.claude/projects` that cannot be read leaves out only its own sessions, with a line in the log naming it, where it kept every session from being listed.
- A look or a place in the dots' order naming a needs-you type or category that is not in use, such as one of a plugin you switched off, no longer stops every other look or the whole order from being used: only that entry is left out, and Settings names it.
- The history of a session another claude runs, opened over its tab, offers Start a copy, as the tab itself does, where it offered Resume until the tab was drawn again.
- A page shown in the Editor, such as an artifact, can no longer send what it reads out through WebRTC, which its limits on loading from the web did not cover.
- Stop, Close and Finish end a session after you selected or copied text in claude, where the session used to run on until you forced it.

## 0.5.0 — 2026-11-30

### Added

- A linked PR shows its title beside its number, in its list and on a needs-you line, and search finds a session by words of it.
  A PR that is not yours says who opened it.
- A PR a session creates with `gh pr create`, naming the repository and the branch, is linked to that session within 30 days even when the command's output was cut short, and with `--web` once you submit it in the browser.
- A panel's row that names a session shows that session's note mark while it has a note, with the note on hover, and a press on it opens the note to edit.
- `setAsideNews` in Settings can keep news on a set-aside session, such as a change on its PR, dimmed and uncounted while the session stays set aside (`"wait"`), instead of showing it at once (`"show"`, as before).
- A session's list of PRs says when each merged or closed, or since when it is open, and a panel type is given those dates too.
- Clear and close, beside Clear on the line that counts what the filter shows, empties the filter and shuts the filters in one press while they are open.
- A panel with Refresh says beside it how long ago what it shows came from a run, with the moment in full when you point at it.
- A press on the folder a panel names beside its title opens a menu with the folder's whole name and path, the session's worktrees to point the panels at, and Copy path.
- A panel type is given each session's place in the order its dot follows, and whether its set-aside mark holds its reasons back, with its reasons strongest first, so it can sort sessions as the app does.
- A review or comment a session posts through GitHub's GraphQL, such as one added to a review you started by hand, links its PR to that session once GitHub says which PR it is on, looked for up to 30 days after the post.
- A comment a session posts on a PR's conversation by its number, as for an issue, with `gh issue comment` naming the repository or the issue's page, or `gh api` to the issue's comments, links that PR to the session once GitHub says it is a PR, within 30 days; a comment on an issue still links nothing.
- An `explorer` panel lists the files that changed in the checkout it looks in: since the branch left its base, not pushed yet, or not committed, flat or as a tree.
  Following the session, it shows each checkout of the project the session worked in, each with its branch, and the main checkout folded when the session changed nothing there.
  It also shows the repositories inside the folder it looks in, such as a theme's and a plugin's in a WordPress install that is no repository itself.
  A button collapses and expands every checkout and, in the tree, every folder, and `"folders": "combined"` puts a chain of single folders on one row in the tree.
  Scrolled down, a line over the list names the checkout and, in the tree, the folders you are in, cut in the middle when it is too long, and a press on a part goes back to it.
  Each checkout can answer a question of its own, picked from the ⋮ on its row, which names its branch and base; the menu over the list reads Mixed while one is, and a pick there sets every checkout again.
  Change the base… in that ⋮ picks what Since branched measures from, for the checkout's branch or the whole project, from the repository's local and remote branches, with how many commits each would count.
  It reads again as files change and when the session beside it finishes a turn.
  A press on a file opens it in the Editor.
- The Editor shows files in tabs, one set per session tab, as a drawer over the terminal area, or docked beside it from its Dock button.
  A file shows whole, with its changes and the changed words marked, coloured by its language, side by side once the Editor is wide enough, and `j` and `k` step through the changes.
  A single press opens a preview the next file takes the place of; a double click or Pin keeps it.
  `"hidden": true` on its layout entry keeps it from docking.
  The × at the end of its head closes all its files at once.
- With both the history and files open in the drawer over the terminal area, a rail on its left edge switches between them, and the history comes back where it was when the files took its place.
- Dock in the history's head puts it in a column beside claude, so you can read back while you type, at a width you drag; the window remembers it.
- On Linux, a session that already runs somewhere else, in a terminal, the Claude desktop app, another tab or another copy of the app, is not resumed in a tab, since the two would split its transcript in two.
  The tab says where it runs, and offers Start a copy, a new session that goes on from it, or Start anyway.
- A session whose transcript replaced an older copy of it, which Claude Code keeps for a while, has a mark on its row saying how many requests that copy holds that the session's history lacks.
  That older copy can be read in the session's history, from a switch in its head or a press on the mark, read-only, with the requests the current transcript lacks edged.
- A press on the file a Read, Edit or Write names in the history opens it in the Editor.
  A file outside every repository, such as a scratchpad file or a plan, shows what changed since the session first changed it.
- A file path claude prints in a session's terminal opens the file in the Editor on a press, at the line a `:42` after it names.
- A `session-view` panel showing Now holds what asks for you, what runs, what is set aside or has reasons you have read, and, while it shows one project, what asks or runs in the others; each row is the session list's own, most with a line per state it is in.
  Place it with `{ "type": "session-view", "options": { "show": "now" } }` in your layout.
  A press on a section's heading folds or unfolds it, and its rows leave out the pin, the set-aside, worktree and siblings marks.
- The Editor splits into two sides from Move to the other side in a tab's menu, and a tab dragged into the other side's row moves there.
  A file opens on the side you pressed last, the divider between them drags their widths, and closing a side's last file ends the split.
- Move to new window in an Editor tab's menu shows the file in a window of its own, which follows no session tab.
  Back to the main window puts it back in the Editor.
- Views of your own: a `.jsonc` file in the config folder's `views/`, such as `{ "id": "pinned", "name": "Pinned", "query": "is:pinned", "groupBy": "none", "sort": "activity" }`, which the view menu offers after the app's views, unless the sessions panel lists its own, and a `session-view` panel shows with `"show": "pinned"`.
  Settings → Sessions lists them under Views, with what is wrong with a file that cannot be used.
  A section that asks what GitHub says of a PR, such as one with `pr.state:conflict`, says why it cannot answer while PR status is off, GitHub cannot be asked or its first answer is not in, rather than standing empty.
- `views` in settings.json changes the views the app ships, such as the review's 30 days with `"views": { "review": { "sections": { "untouched": { "name": "Untouched 14+ days", "query": "active:<today-14d" } } } }`.
  Settings → Sessions lists the views and what you changed, with a Reset for each.
  `views` changes Everything and Recent too, such as `"everything": { "query": "-is:finished is:pinned" }` for only the pinned sessions.

### Changed

- A PR's colour says whose turn it is: a state that is the author's to act on, such as a conflict on a PR you review, leaves it plain and says "waiting on the author", and a PR you review with new commits or your review asked takes the colour of that needs-you mark.
  The roles in `needsYou` decide whose turn each state is.
- Undo of a close or a finish starts claude again in a tab whose claude that close or finish ended.
  `undoRunning` in Settings set to `"cold"` brings it back without starting it, as before.
- Setting a session aside stops a claude running in its tab and closes the tab once claude has gone, so a reply there cannot take the mark off by accident.
  `setAsideRunning` in Settings keeps the tab (`"stop"`) or leaves claude running (`"keep"`, as before).
- Every set aside, from a session's menu too, raises a message saying until when, whose Undo puts back the mark, the tabs and claude.
- Closing the tab of a session that is set aside says until when, and offers Clear set aside.
- Undo of a close, a finish or a set aside brings the tab that was on show back on show.
- Hovering a time says what it is, such as "Last active: Tue 3 Nov, 09:00", and that time, a set-aside date and a reminder's date follow the language in Settings, in one format, to the minute.
- A row in the review reads as it does anywhere in the list, with its time and model, since its section's heading already says why it is there.
- Hovering anywhere on a session's row shows its name, its line in full, its state, its times, its PRs with their dates where GitHub gave them, and its whole note, where the name and the time each had a tooltip of their own before.
- A session's whole name shows at the top of its menu, a project's whole name in the project switcher's list, and a session's whole name in a notification, wrapped rather than cut short.
  A session's or group's name in a menu wraps in full too, where it was cut on one line, and a name without spaces wraps rather than running out of the menu.
- A session's menu says when claude has not left a stop, and when the session was last active and when it was finished, where that is known, as a date and time rather than how long ago.
  A project's menu opens with its name and its folder's path, and a group's with its name and its project.
- A menu leaves out what cannot be done now, such as Clear needs you on a session nothing marked, where it showed it dimmed with why in its tooltip.
  `unavailableItems` in Settings set to `"dim"` shows them dimmed, as before.
  A session's Siblings and Worktrees still list every one, a sibling whose folder is gone or a gone checkout dimmed.
- A list panel's line saying its last run failed unfolds, on a press, what the script wrote about it, where that was on hover only.
- A finished session reopens in one press, from Reopen on its row or in its menu, a sibling or a panel's link, where it took Unfinished first; a message says so, and its Undo finishes it again.
- The session list keeps up with a thousand sessions: a key in the search and the minute's clock no longer redraw every row, and a burst of status changes repaints the switcher once.
  Rows a search brings back appear from the top over a few frames.
- The collapse-all button's two chevrons point at each other to collapse and apart to expand, as a code editor's do.
- The review counts its 30 days in whole days from midnight, so a session joins Untouched 30+ days, and Keep lets it back in, when the day turns rather than at the hour it crossed.
- The search box is a query field that searches and filters in one: `is:pinned OR is:running`, `-is:pinned`, `has:pr`, `active:>=today-7d`, `is:asking`, `project:current` and more, in the style of GitHub's search.
  The filter pills and date presets write their terms into it, and a filter you left on comes back as its query.
  Words are matched each on its own, so `fix login` also finds "login page, fix it"; put a phrase in quotes to find it whole.
  The 7d and 30d presets count whole days from midnight, today included.
  A session's id is found from its start or its end, no longer from its middle, so a short number does not match every id that holds it.
  A term that does not read is underlined with why under the field, and the list is dimmed until it reads.
  "Every field and the syntax", at the foot of the filters, unfolds the syntax and every field with its values, a press on a value adding it to the field, and the guide has a page on queries.
- A session's dot, its menu, its tab and the strength order in Settings say "Working" where they said "Busy", and "At its prompt" where they said "Ready".
- The query field is always on screen, on a row of its own under the view menu, with the funnel at its end.
  The funnel opens the filters beside the session list rather than above it, the pills named in words under what they ask about, and they stay open until the funnel, their × or Esc shuts them.
  A filter left on no longer shows as a row of chips, since the field shows it, and the filters start shut at every launch.
- Picking another view while selecting several keeps what is ticked, and the bar offers Unfinished and Delete… once the ticked rows on show are all finished.
  The line counts every session ticked, and says how many of them are not on show, hidden by a search, the view or the project picked, in a button that shows every ticked session in the list, with Back to return.
  Each act of the bar unticks the sessions it was pressed for.
- Keep says it keeps a session out of the review, no longer naming a number of days.
- A view menu under the sidebar's header takes Grouped and Recent's place: it names the view on show and picks Everything, Recent, Finished, Review, Now or a view of your own, the list drawing each by project, flat or under its sections.
  `views` in the sessions panel's options in your layout file picks which views it lists, and in what order; Open views folder opens the folder your own views go in.
  A list you had on Grouped opens on Everything.
- The Finished pill among the filters is gone: the finished sessions are the Finished view, picked from the view menu.
  A list you left on the finished sessions opens on the view you had picked.
- The Review button is gone: Review is a view in the view menu, narrowed by what you type as any view is, and its sessions are ticked from Select sessions… in a section's menu.
  The usage record no longer notes the review opening and ending.
- + New starts a session in the project on show, in every view, where it asked for a folder each time, and its ▾ offers a worktree session there or another folder.
  In All it still asks for the folder.

### Fixed

- A review or comment a session posts inside a shell `if …; then` or a loop's `do` now links its PR to the session.
- A session set aside after it was marked as needing you shows claude at its prompt when its turn ends, and counts in the project switcher, instead of only its dimmed mark.
- A link that claude breaks over several lines opens whole wherever it is clicked, and hovering a link in a terminal shows where it goes.
  A link claude sends now shows only its text, as in a browser.
- A session you marked read is unread again when something new needs you there, such as a merge conflict on its PR or the day you set it aside until, instead of the news arriving already read and uncounted.
- A panel's command, a session or a panel's shell asked for while the app is quitting is no longer started, where the quit, having already stopped the others, would not have stopped it.
- Ctrl+C copies what is selected in a claude tab or a panel's shell, where it sent an interrupt and only Ctrl+Insert copied; with nothing selected it still interrupts.
- Under WSL a link the app cannot hand to Windows now says so, and why, where it did nothing, as when the app's way to Windows had broken.
- A session marked for a PR's failing checks, merge conflict or requested changes is no longer marked for it once GitHub stops saying it, such as when the checks run again, while PR status is on and a session still links the PR.
- Quitting the app on Linux ends what a session, a panel's shell or a panel's command left running, such as a process that ignored the stop or a background job started with `nohup`, and a PR lookup or git still under way, where those ran on after the app had gone.
- A menu taller than the window stops at the window's edge and its items scroll, where the items past the edge could not be reached.
- Setting a session aside again takes off the reminder the earlier set aside left, where it stayed listed and, on the new day, the old day's reminder was the one that came back.
  The new day now brings its own reminder, unless something else the session needs you for still stands.
- A request in the history has the whole width for its words, its number, time and any mark on a line of their own under it, where in a narrow history a long mark such as "sent while claude was working" squeezed the words to one a line.
- A panel's buttons beside its tabs stay on the tabs' first line when the tabs wrap onto more lines, as the terminal's tab bar keeps its own, where they sank to the middle of the header.
- A panel's notes show under it only while it is the panel on show in its group, where a panel behind the rail put its notes under the one on show.
  Many notes scroll within part of the group, where they pushed the panel's list up under its header.

## 0.4.0 — 2026-11-09

### Added

- A filter for sessions whose folder is gone, next to the other filter pills — the set to clean up, or to put folders back for.
- A config folder for the files you may edit or share, `config/` inside the app's data directory, holding your `settings.json`, the layout file `layouts/default.json` and the scripts it points at; the app reads and watches it, and Settings shows where it is with an Open button.
  Its files are JSON that may also carry comments and trailing commas.
  The app writes `settings.json` at a launch that finds none, with every setting at its default, when you save in Settings, keeping your comments, and once to move in the launch flags you had set, and its own files, whose names end in `.local.json`, and never any other file of yours.
- A layout that arranges the whole window, from that file: rows and columns of panels with the sidebar and the terminal among them, sized in shares or pixels and resized from dividers, where a double-click puts back the file's sizes.
  A mistake in the file is named where it is instead of dropped, and no file can leave you without the terminal; without a file, the window is as it was.
  The sizes you drag to, the groups you fold and the panel you pick are kept in `layouts/default.local.json` beside it, in the file's own field names, so keeping one for good is moving it into your file.
- A `command` panel type: a command line or a script, run in the active tab's folder (or the selected project's) and shown as plain text, run again when you switch project or tab or press Refresh.
  A `cwd` option runs it in a fixed folder instead, whatever is selected, or in a subfolder of the project.
  An `interval` option runs it again on its own, out of sight too, leaving what it last printed on show until the new run ends.
- A `terminal` panel type: plain shells, as tabs in the panel's header, each started where you are working when you make it with `+`, and staying there when you switch tab or project.
  The tabs are the selected project's, All shows every project's in a row each, which fold to one, and a switch ends no shell.
  A tab renames, restarts in the current folder or closes from its menu, and closing or restarting a shell with a command running in it asks first, naming the command.
  After a shell exits, any key starts a new one.
  The tabs come back at the next launch, and each shell starts again when its tab is shown, in the folder it was in when the app quit, on Linux.
  It takes the same `cwd`, and a `scope` to show the same tabs in every project, which a fixed `cwd` does unless told otherwise.
- Several panels in one group, switched from a strip of icons whose dot says a command failed, or a session is waiting for you or needs you; a panel out of sight keeps what it was doing, and runs again on its interval and, once it has run, on a switch to another folder, so the count on its icon follows the switch once that run ends.
- Folding a group of panels to its strip of icons, from a chevron on the divider beside it or by clicking the icon of the panel on show.
  `folded` in the layout file starts a group folded.
- Clicking a group's name in the tab bar takes the session list to that group, as a project's name already does; either one flashes the heading it lands on.
- A new, empty group from a project's options; a group used to need a session to start from.
- A log file, one per launch and day, to send along when something goes wrong: Settings shows its folder with an Open button, and the log of a launch that crashed is kept for longer.
- A history of each session, laid out as claude shows it: every request, the commands claude runs itself such as `/model` and `/compact` among them, with claude's messages and tool calls in order, a run of tool calls folded to one line you can open, and a subagent's report the same way, from the start of the session and across compactions.
  It slides in over two-thirds of the terminal from the bar beside it or with Ctrl+Shift+↑, steps with Ctrl+Shift+↑ and ↓, and goes back to claude with Back to live, Esc, or a click on claude beside it; each tab keeps its history open where you left it.
- A bar beside the terminal marking every request, reply and pin, and lighting what is in view; pressing on it opens the history at that point and holding the button scrolls it with the pointer, and hovering it opens a list that the wheel steps through one entry at a time.
- Pinning a request or one of claude's messages in the history, with its star; the pin lasts, and shows in both sessions of a fork.
- Panel types of your own: a folder under `panel-types/` in the config folder, with a `panel.json` and a script that prints a list, is a type of that name, drawn with links, sections that fold and a count on its icon, and run again on an interval even out of sight.
- A row of such a panel can start a Claude session with a first prompt, in the project and group you pick in the app's own dialog, which shows what would start before anything does.
- Such a row then shows the status dot of the session it started, with a count when it started several, and a press on that dot goes to the session or offers them all; pressing its action again offers to continue the latest rather than start another.
- A choice in Settings for the sessions that were running when the app closed: their tabs come back without starting at the next launch, or start again, and either way they are marked as needing you, a mauve dot that says why, until you act on the session, such as typing a prompt there, closing the tab, leaving claude yourself, marking it finished or choosing Clear needs you.
  It is `runningSessionsAtLaunch` in `settings.json`, `"cold"` or `"start"`, and `"cold"` until you choose otherwise.
  Whether they are marked is a needs-you type you can switch off, `app.was-running`.
- A panel's run can say when it runs next: a line such as `next=5m` in the file `CLAUDE_UI_CONTROL` names runs it again that long after, from `10s` to `24h`, in place of its `interval` or without one.
  `next=off` leaves it until something else runs it, and a `command` panel and a type of your own read it alike.
- A `watch` option, `"watch": "git"`, runs a panel again when the git working tree of its folder changes, looked at every 30 seconds, out of sight too, once a burst of changes has settled.
  A folder in no working tree says so in the panel's place, and when git cannot answer the panel's check it asks again three times, then waits until something looks again, such as Refresh.
- Each tab has its session's menu too, from a kebab beside its button or a right-click on the tab.
  Every tab is 12px wider to make room for the kebab, so a long title shows as much as before.
- A row of a panel type of your own can show a tooltip on its first line, from a `tooltip` the script gives it, such as all of what that line shortens.
- A session whose turn has ended while work it started still runs, such as a shell, a monitor or a subagent left in the background, says so on its dot instead of showing ready, and the dot's tooltip names that work, as in "Working in the background: 1 shell".
  It shows ready once that work has ended, on its own or stopped from claude's own task list, and claude has answered it; an artifact claude watches for comments does not count as such work.
- A `positive` tone for a row of a panel type of your own, which marks its leading edge green.
- A row of a panel type of your own can carry a short mark before its text, `lead`, coloured by a tone of its own, and a short text at the end of its first line, `trail`, such as a count.
- A list of a panel type of your own can be compact, with `"compact": true` in what its script prints: its rows lose the card around each, and a row's text keeps to one line.
- A row of a panel type of your own can have its text cut short at its start, with `"cut": "start"`, so a long path keeps its end, such as its file name, in view; such a row keeps to one line.
- A row of a panel type of your own can hold rows of its own, `children`, which it folds away and back from a chevron, as a file tree folds a folder; a section's count counts the rows that hold none.
- A list of a panel type of your own can offer several views, such as flat and as a tree, with `views`: the panel's header then switches between them, the script is told which with `CLAUDE_UI_VIEW`, and a panel entry's `view` in the layout says which it shows until you pick another.
  The view you pick is kept for the panel on this machine.
- A section of a panel type of your own can show a tooltip on its heading, from a `tooltip` the script gives it, such as all of what its title shortens.
- A session's PRs, as Claude Code links them in its transcript: a mark on the session's row counts them and lists them, the session's options list them too, on its row and its tab, and each opens its page in the browser.
  A filter shows only the sessions that link one, and searching for a PR's number finds the session that linked it.
- A row of a panel type of your own can have several lines under its first, `detail`, each made of parts with a separator between them, ` · ` unless the list or the row names another.
  A part can be a link of its own, which opens in the browser instead of the row's, show a tooltip, and take a tone.
- A panel type of your own can declare an option whose value is a list, `"kind": "list"`, of texts or of objects of the `fields` it declares, such as several buttons, each with its own word and prompt.
  Its script gets the list as JSON.
- A row of a panel type of your own shows its first action as a button and the rest in a menu behind a ⋮ at its end, and a list's `buttons` says how many show as buttons.
- A filter for the sessions set aside, beside the live one.
- Folding the tab bar to one row, from a chevron on the line under the tabs, as a group of panels folds from its divider, to give the terminal the room: the row of the tab on show stays, or the first row when no tab is on show, and while a tab folded away is waiting for you, is ready and not marked read, or is marked as needing you, the chevron turns into its status dot.
  It stays folded across a restart.
- A session's options, on its row and its tab, open with what the session is: its title, project and group, every state it is in on a line of its own with its dot, such as ready and needing you at once, until when it is set aside, when it was last active and on what model, when it was finished, its worktree, the start of its note, and why it can't run when its folder is gone.
  Those lines wrap rather than being cut short.
- A session's options now hold the actions you could only take from its row or tab, so a session can be dealt with from wherever it is listed: Open, Show in list, Pin in list, Mark as read, Stop session and Close tab.
  Stop session, Close tab and Finished each do their one thing, so a running session closes from its options without being stopped first; one pressed while claude is on its way out changes what its going does, such as Stop session keeping the tab of a close.
  Show in list from a tab or a panel's row widens the list to All when it shows another project, so the tab you are in stays on show.
- A finished session has options too, in the finished view: what it is, its siblings, PRs, worktrees and scheduled tasks, its note, its id, Unfinished and Delete session….
- A project's and a group's options start a session there, New session and New worktree session…, and a project's has New session in group, which reaches a group the filter hides as well, and Jump to group, to the places its heading's jump button offers.
- A session's dot shows when its claude has been asked to leave and has not gone yet, as a pulsing square, for as long as that takes.
  Meanwhile what was asked, Stop session, Close tab or Finished, becomes its force on the tab's button and in the session's options, Force stop, Force close or Force finish, which can be pressed from a second after the ask until it is pressed.
- On WSL, a paste of files copied in Explorer pastes their paths, in a session or a panel's shell, so claude attaches an image file; it needs `wl-clipboard`, and reading the files from Windows usually takes about a second.
- A session's PR mark takes the colour of what GitHub says of its PRs: yellow for changes requested, red for failing checks or a merge conflict, green when approved and ready to merge, grey once all are merged or closed.
  Its tooltip says what set the colour, and its list and the session's options name the state of each PR GitHub has answered for.
  The app asks with `gh`, on your own login, so it needs `gh` installed and logged in; **PR status from GitHub** in Settings, `prStatus` in `settings.json`, turns it off.
- Hovering a session's time in the session list shows the date and time in full, as a request's time in the history already did.
- A clock beside a running session whose last turn left a task scheduled, a `/loop` wakeup or a cron of the session's own, on its tab and its row; hovering it names each task, a cron's schedule, and whether it ends with the session or comes back when you open it again.
- A tab you stopped, or that was still running when the app quit, keeps its clock, muted, for the crons that come back when you open the session, also after a restart, until the session runs again and reports its own; a session that had only `/loop` wakeups keeps none.
- A stop, close or finish claude has not left three seconds after the ask says "hasn't left" beside the session's name on its tab and its row, and, when its tab is not on show, in a toast that stays until claude leaves and names what the session has scheduled; clicking the toast brings the tab on show, where claude may be asking you something.
- A session's worktree badge counts and lists the checkouts it changed files in, with the worktree it runs in or left, from its row and as Worktrees in its options, when there are others besides that worktree, and a session that changed files in a worktree it reached by path or with a `cd` has the badge too.
- A panel without a folder of its own follows its tab's session into the worktree claude is changing files in, also one it reached by path or with a `cd`, and back once claude changes a file git does not ignore in the main checkout.
  Its header names the folder it looks in beside its title, the worktree's name with its mark or the project's folder.
- Picking a checkout from that list points the panels there while that session is on show, with a star beside the folder their header names, until you pick Follow the session in the same list; while the checkout is gone, they follow the session.
- A session's options hold its clock as Scheduled, listing its tasks as the clock's tooltip names them.
- A choice in Settings, Leave button, for the button beside a session's menu on its tab: stop, then close the tab, as before, or stop, then mark its session finished; close or mark finished in one press, claude asked to leave first; or no button, leaving it to the session's menu.
  It is `leaveButton` in `settings.json`, `"stop-close"`, `"stop-finish"`, `"close"`, `"finish"` or `"none"`, and a middle-click on the tab does what the button does, or nothing without one.
- Undo in the message a closed tab or a finished session leaves, from any button, its options or a middle-click: it puts the tab back where it was, without starting it, and makes the session unfinished.
  Such a message stays 8 seconds, and while the pointer is on it.
- Set aside… in a session's options, a dialog that asks when to come back, tomorrow, in a week, a day and time you pick or whenever, and where it stands, which is the session's note; the mark shows as a bookmark on its row and its tab, and is kept whether or not it has a tab.
  Its choices are yours, `setAside` in `settings.json`, such as `"in 2h"`, `"in 3d"`, `"tomorrow 08:00"` or `"next monday"`, offered in the order they would come with Whenever last; a choice with a day and no time of its own comes due at 09:00, or the time `setAsideTime` gives.
  When its moment comes it needs you, saying it was a reminder for then, or why it needed you if it already did; typing a prompt there, Clear set aside and marking it finished take the mark off, and leave the note.
  A session that needed you before you set it aside shows that dimmed, counting for nothing while it stays set aside, and one that needs you afterwards shows it in full.
- A language for times and dates, `locale` in `settings.json` and Language for times and dates in Settings, such as `en-GB` for a 24-hour clock and weeks from Monday on a system that reads as US English.
  Time fields follow it from the next launch, the rest of the app at once.
- A session is marked as needing you when a PR it links gets something new that needs you, with the PR and its change in the dot's tooltip, such as "PR #35777 merged": merged, closed or opened again on any PR, and on a PR of your own an approving review, changes requested, also again while an earlier request stands, failing checks or a merge conflict.
  A session that needs you for more than one reason keeps them all, each on a line of its own in its dot's tooltip and at the top of its options, by category and newest first within one.
  A change while the app was closed marks at the next launch; it needs PR status on in Settings, and turning that on starts from the PRs as they are then.
  If PR status is on when you first start this version, its first whole answer from GitHub marks only the sessions with a tab or set aside whose PRs already need you by then; with it off then, turning it on later marks only what changes after.
- A panel type of your own decides what a press does, on an action, a row or a part of its detail, from the verbs `session`, `open-session`, `open-url` and `copy`.
  Hovering a row or a part shows only the type's own `tooltip`, so a type that wants a link's address shown puts it there.
- A panel type of your own can show a session's name in a row's texts and its status dot before the row's actions, both kept current between runs, from the session's id; a press on that dot marks the session read, as on its row in the list.
- A panel type of your own is given the sessions the app has in a file, with each one's status, group, needs-you and set-aside marks and PRs, to choose its rows from.
  `"watch": "sessions"` runs it again when that file would say something new.
- Selecting several sessions in the list: Select sessions… in a project's or a group's menu ticks its sessions, and Select… in a session row's menu ticks that one, then a bar marks finished, sets aside, moves to a group, stops or closes the tabs of every one ticked in one go.
  A press on a row ticks it, Shift ticks a run, a heading's box ticks every row under it, and Done or Esc ends it.
  Finishing, setting aside and closing raise one message with one Undo for the sessions that are not running; a running one's comes once claude has left it.
  Among the finished sessions the bar makes every one ticked unfinished, with one Undo, or deletes them after one question for all.
- A review, from the Review button under the sidebar's header, counting what it holds: the sessions without a tab, not finished, set aside or kept, that are ready to finish, every PR they link merged or closed, or untouched for 30 days, each row saying why it is there.
  Finished, Set aside… and the new Keep, which holds a session out of the review for 30 days, take rows out, and the review ends once nothing is left; with PR status off, an open review's Ready to finish says it cannot tell.
- Recent, switched beside Grouped under the sidebar's header: the sessions in one flat list, last worked on first, each row naming its group, and in All its project, with pins left where their time puts them.
  The choice is kept as the session list's view, so `"view": "recent"` on its entry in the layout starts it there.
- Finished and Set aside… beside Undo in the message a close leaves, for the sessions it closed, whatever closed them: the tab's button, its menu or the bar.
  The message either one leaves has an Undo that puts the tabs back too, and cancelling Set aside… brings the close's message back.
- Each reason the app marks a session as needing you for, a PR's change, a reminder or running when the app closed, can be switched off, alone or with its whole category, and a PR's reason given the `roles` it marks for, by `needsYou` in `settings.json`, such as `"needsYou": { "pr.approved": { "enabled": false } }`.
  Its marks already there go, and a `needsYou` with a mistake is not used at all, which Settings names; the reasons and their ids are in the guide.
- Which state a session's dot shows when several hold, such as busy and needing you, is `strength` in `settings.json`, a list where the first that holds wins, so a category such as `back-to-work` can show over a busy claude; the default shows the dots as before.
- How each status, needs-you category and type is drawn is `looks` in `settings.json`: a colour, a dot, ring, spinner or icon, a pulse, or the look of another, each field set or left to what it belongs to; nothing changes until you set one.
- The sessions file gives each PR's `role`, whether it is yours, one you review or someone else's, and for an open PR its approvals, whether new commits came since your review, and whether your review is asked.
- How many approvals a repository's PRs need is `approvals` in `settings.json`, such as `{ "acme/app": 2 }`: below it a PR is not green and marks no session as approved, and a session's options show "1 of 2 approvals", and "reviewing" or "someone else's" on a PR that is not yours.
- A session linking a PR you review needs you when new commits come since your review, or your review is asked, both in Look again.
- A session links a PR it posted a review or comment on, where Claude Code itself links none for a review, so a review session needs you when that PR moves on; the command has to name the PR's repository, as `gh pr review --repo` and a `gh api` call under `repos/<owner>/<repo>/pulls/<number>` do.
- A panel row's `session` action can name its PR with `pr`, the pull request's page, and a new session started from it is linked to that PR before claude has acted on it.
- A panel row that names a session has that session's menu behind its ⋮, so a session in another project can be stopped, set aside or marked read from the panel; the row's own actions beyond its buttons come first in that menu.
  A list panel row's options catch up with its list's next run once anything else in the app changes.
- The sessions file says of each session whether it asks for you now, `asks`, by the rule its dot and the project switcher's count follow, so a panel can count what needs you as the switcher does.
- The sessions file says of each session whether its claude is running in a tab, `running`, so a panel can list what runs, in any project.
- Settings lists what can mark a session as needing you, each category and type with its id and its look, which are off and what `needsYou` changed, and the order the dots show states in; what it shows but cannot change, these and the approvals, says where in `settings.json` it is set, with Open config folder.
- Settings says the default under every setting `settings.json` gives other than it, with a Reset that writes the default back when you save, and Only what differs narrows every section to those settings.
- A usage record, `usage.log` beside `meta.json`, noting each time sessions are finished, set aside or kept or that is undone, each opening and ending of the review, and each needs-you mark and what settled it, so how the app is used can be counted over weeks.
  It holds moments, session ids, types and counts, never a title, a prompt or a note, stays on this machine, and keeps a year.
- Any panel fills the window from a button in its header, the session list's at the end of its header and the terminal area's at the end of its tab bar, and the same button brings the layout back as it was.
  Opening a session from anywhere but the terminal area brings the layout back too; full screen is off again at the next launch.
- Show in list and a project's or group's name in the tab bar bring the session list into view when its group is folded, it is behind another panel, or another panel fills the window.
  Switching tabs leaves the sidebar folded, and the tab's session is in view in the list once you unfold it.
- A click on the tab on show while you are typing in it shows its session in the list, as Show in list does; its tooltip says so, unless its folder is gone.

### Changed

- A session stopped before you had sent it anything comes back as the same session when you start it again, keeping its pin, note and group, instead of returning as a new one.
- The filter button is a funnel instead of a magnifier: closing its panel keeps the filter on, which is not what a search box does.
- Icons in the sidebar and tab bar share one line weight.
- Closing the filter panel while a filter is on leaves a row showing what is on — the search text, each filter, the date range — each with its own ×, above the count and Clear; press the row to open the panel again.
- Every scrollbar, the project switcher's and the panels' too, is the thin one the session list and the terminal had, with a lighter thumb that is easier to see, instead of the system's own.
- Project names in the tab bar are in full text colour, as their headings in the session list are.
- Making a group from a session's options takes the list to the new group at the top of its project, instead of leaving the session to move out of sight.
- A tab that isn't running says so with a Resume button and a Show history button, instead of asking you to click its tab.
- Starting a session in another project while you are in a project view takes the session list to All at its top, as choosing All does, instead of keeping the previous project's scroll position.
- The default launch flags are kept in the config folder, in `settings.json`, where Settings saves them, where you can edit them by hand, and where the ones you had set move by themselves.
- Ctrl-C twice in a session's terminal goes to claude, as in any terminal: from its prompt claude exits, or first asks what it has to, and the tab closes when it has gone.
  The app used to close the tab itself on the second press.
- Every kebab is narrower, its box hugging its three dots, so its dots sit closer to the control beside it; a session row's title, outside the finished view, gets 12px more room.
- A borderless icon button, such as a kebab, the pin or a tab's close, turns accent blue on hover instead of filling with an outline; a bordered one, such as the + beside a project, fills as before.
- A project whose sessions are all finished stays in the session list and the project switcher, saying so under its name, instead of disappearing, and finishing the last session of the project you are in keeps you there.
  Deleting its sessions takes it away.
- Changing a filter opens every section again, where a fold made under the filter used to last until the filter was cleared, and could hide a new match.
- Collapse-all and a project's group jump work while a filter is on, folding and opening what the filter shows.
- Finished is one press on a running session too: claude is asked to leave, its tab stays for anything claude asks on its way out, and the session is marked finished and its tab closed once claude has gone.
  Going on working meanwhile, with a prompt, a `/resume` or a `/clear`, calls the finish off, a prompt with a message saying so; quitting before claude has gone leaves the session unfinished.
  Marking finished a session whose tab is open but not running closes the tab at once.
- The app no longer opens a finished session again: a finished sibling in a session's options says it is finished, and a tab left open for one does not come back at the next launch.
- A session's status dot reacts to a click only while the session is ready, waiting for you or marked as needing you, when a click marks it read; any other dot no longer looks clickable, and a click on it does what a click beside it does.
- The arrow beside a project's or a group's + is there outside a git repository too, its New worktree session… greyed out saying why, where the arrow used to be missing.
  A project's and a group's options open with the ways to add something there, on a project New group… among them, and end with the moves, Move to top, up, down and bottom, where it has any, which used to come first.
- Options opened from a ⋮, or by right-clicking a tab, change while they are open to match what they list, such as a session that stops meanwhile, instead of showing what was true when they opened.
- A session Claude has not named, and that started with a slash command, is named after the command without its `/`, such as `review 35676`.
  Forking a session Claude has not named no longer offers its first prompt as the fork's name.
- A session with nothing asked in it yet reads `New: <folder>` in the session list and on its tab alike, where one read from disk said "(no prompt yet)" in the list and showed part of its id on its tab.
- A ready session's dot stays ready when claude reminds you, a minute later, that it is waiting for your input, where it used to turn to waiting.
  A permission prompt, a question or another notice from claude that may ask something still turns it to waiting.
- A session's dot no longer turns to waiting for claude's notices of something finished, such as a login that succeeded, an agent that finished, or a form an MCP server asked you to fill in that has its answer.
- The date filter's calendar starts its weeks on the first day of the language for times and dates, Monday for en-GB and nl-NL, as Pick a date…'s does.
- The note dialog names the session in its title, with a line under it saying where the note shows and that saving it empty removes it.
- The session list's order catches up with what was last worked on within a minute, where a session worked on again used to keep its old place until something else changed the list; nothing moves while the pointer or the keyboard focus is in the list, or a menu from it is open.
- Archive is called Finished, and Unarchive Unfinished, in a session's options; the archived view's filter is Show finished sessions, and a finished row says when it was finished.
  Your archived sessions are your finished ones, and the filter keeps its state.
- A dot's tooltip lists every state its session is in, as the top of its options does, both in the order the dot picks by after what its tab says, so a busy session that needs you says why on hover too.
- The project switcher shows how many sessions in other projects need you, in place of a dot that rolled up every project, and each project in its list shows how many of its own do; in All it counts every project.
  With nothing needing you elsewhere and something working there, it shows the working dot.
- The live strip at the foot of the sidebar is gone: the project switcher counts the sessions in other projects that need you, and All shows every project's sessions in the list and the tab bar.
  A panel type of your own can list what needs you and what runs from the sessions file, with each session's dot and menu on its row.
- A dialog's button that cannot be pressed yet, such as Set aside before a time is picked, is dimmed, where it looked like one that could.
- Settings is in sections, General, Sessions, Needs you, Appearance, Version control and Logs, listed on the left beside the one on show; a section holding a setting whose value in `settings.json` is not used is marked in the list, and one Save keeps what you changed in every section.
  Save can be pressed only while there is something to save; a setting changed and not yet saved has a blue bar down its left edge, and its section a blue dot in the list.
  The dialog is as large as the window allows, and a section's name stays in view while its settings scroll.
- The filter's button and Collapse all sit on the row under the sidebar's header, after Review, leaving the header's room to the project's name.
- A session whose claude has stopped at its prompt reads Ready, where it read Idle.

### Fixed

- A session you `/clear` stays in the group it was in, instead of the tab dropping out of its section.
- Compacting a session shows it as busy while it runs and ready when it finishes, instead of leaving the dot on whatever it said before.
- Entering or leaving a worktree, and gaining a sibling, show up in the session list when they happen instead of waiting for some unrelated change.
- Stopping a session now ends it.
  It was asked once, with a signal it was free to ignore, and the session could keep running while the app showed it as stopped — including the sessions left behind when you quit the app.
- Switching model with `/model` updates the model shown in the session list straight away, instead of only once that model had answered something.
- The tab bar puts projects in the order you set, like the session list.
  It used to order them by whichever project you happened to open a tab for first, which moved on its own as tabs came and went.
- A session whose folder no longer exists says so instead of quietly starting in your home directory and moving itself there in the list.
  Such a session, its tab too, is dimmed and can't be opened or forked, and a project whose folder is gone can't start new sessions — with the reason on hover.
  A project whose folder is gone is marked with a crossed-out folder and a muted name in the project switcher, on its heading and in the tab bar.
  Pinning, notes, finishing and deleting still work, and a session comes back to life if you put its folder back (for a worktree, recreate it at the same path).
- Screen readers announce the filter button by name; it had none.
- The filter count's total is what you are filtering — the selected project's sessions, and in the finished view its finished ones — instead of every session in every project, finished included.
- A group's icon in the tab bar is muted again, as it is in the session list.
- A menu opened near the bottom of the window opens upward, instead of running off the edge.
- With the open or live filter on, the session list follows your tabs as they open, start, stop and close, instead of waiting for something else to redraw it.
- When the project you are in has no sessions left, the tab bar goes back to All along with the list and the switcher, instead of staying empty.
- Closing the tab of a new session that never wrote anything takes its row out of the list, instead of leaving it there until something else redraws the list.
- When your last session is gone, the empty terminal area tells you to start one with + New, instead of pointing at a session list with nothing left to pick.
- The project heading's new-session caret keeps its hover look while its menu is open, as every other menu button does, instead of changing colour as you move onto the menu.
- In a project, once you have folded each of its groups by hand, the collapse-all button offers to expand them, instead of still offering to collapse them.
- Clicking the notification for a session that is waiting for you or is ready also shows its row in the session list, unfolding its group.
- A session that has left its worktree keeps its worktree badge, which it used to lose as soon as it left.
  The badge is muted then, unless claude's newest change is in a worktree, and its tooltip says whether the session was closed in the worktree or moved out of it, and where it runs now, and the worktree filter still finds it.
- Stopping a session or closing its tab leaves anything claude asks on its way out in its tab to answer, such as whether to keep a worktree with changes, instead of ending the session over the question; a prompt, `/resume` or `/clear` typed there calls the stop off.
  The tab stays until claude has gone, and for a session that has not gone a second later the stop button becomes a force stop.
- A tab whose session failed to start closes with one press of its button; selecting it tries the start again, as selecting a stopped tab does.
  Its button used to send a stop nothing answered, so it never closed the tab.
- On macOS, closing the window ends its sessions as quitting does, instead of leaving them running out of any window's reach until the app quit.
- A click in the session list, the project switcher, the tab bar or a list panel counts when it changes at the same moment, unless the change moves what you clicked, and a button there you reached with the keyboard keeps the focus; both used to be lost.
- A tab dragged while the tab bar changes, such as an open tab's session changing status, still moves where you drop it, instead of staying where it was.
- A session you had to force to stop no longer goes on showing busy or waiting, on its own dot and on its project's in the switcher.
- A session title with a word too long for its row, such as a link, wraps as the rest of the title does instead of being cut off where the row's buttons begin.
- A subagent still working after its session's turn has ended no longer turns the session's dot back to busy.
- A session's dot no longer stays busy after Ctrl+C or Esc interrupts its turn, or waiting after Esc turns down a permission prompt: it shows ready, or working in the background while work from an earlier turn, or a shell, a monitor or a subagent the interrupted turn started, still runs.
- A session's dot shows waiting as soon as claude asks for permission, instead of about six seconds later, or not at all for a prompt you answered within those seconds.
- A session's dot shows claude working again a second or so after you turn a prompt down with feedback, instead of waiting until its next tool had run or its turn ended.
- On macOS, the folder picker behind + New shows hidden folders as well, and can make a new folder.
- Every ⋮ button has a name a screen reader says, the one its tooltip shows, such as "Session options".
- The point on a menu's edge no longer cuts into the item beside it when that item is highlighted, such as All in the project switcher.
- Moving a project up or down always passes the next project in the list, where a new project's first move down sometimes did nothing.
- The buttons at the top of the sidebar, + New included, all hover alike, and Filter, + New and Settings show an open look, distinct from their hover, while what they opened is up, where the filter's used to be its hover and Settings showed nothing.
- A click on a tab counts when the pointer moves a pixel or two during it, instead of starting a drag and leaving the tab unchosen.
- A button that can't act for the moment, such as a tab's while its session starts, can be reached with the keyboard to read why, instead of being skipped.
- A session you go on in with claude's own `/resume` inside a tab is the one the tab then follows, with its own title and group.
  A finished session resumed that way is made unfinished, and a message says so.
- A session you go on in with claude's own `/resume` while another tab runs it is handed back: that claude is stopped, also one you had asked to leave, its tab stays on the session it was on, and the tab running the session comes on show, since two claudes in one session branch it, and a later resume shows only one of their turns.
  A tab that only held the session, with nothing running, closes instead.
- On WSL, Ctrl+V in a session or a panel's shell pastes the text on the clipboard at once, instead of claude showing `Pasting…` for seconds while it first looked for an image.
  Alt+V pastes an image into claude; on macOS and on Linux outside WSL, Ctrl+V reaches claude as before.
- A session that starts with a command claude runs itself, such as `/clear`, `/model` or `/effort`, is no longer named after it, but after the first thing asked in it, and reads `New: <folder>` until then.
- The times in the session list, such as "5 min ago", keep up with the clock, instead of staying what they were when that part was last drawn, which for a session you were not using could be hours behind.
- The month in the date filter's calendar no longer sits low in its popover.
- A jump to a group lands at the group's first row from anywhere in the list, where from inside the group it stayed put and from below it landed at the group's end.
- A project's jump menu shows each group's dot as it stands, also while the menu is open, where it could show a status from before the last change.
- A terminal coming back into view, a shell or a claude tab, has its scrollbar where its lines are, where it could sit at the top while the terminal showed its last lines.

## 0.3.0 — 2026-08-29

### Added

- A filter for sessions carrying a note.
- A settings screen, behind the gear in the sidebar header.
  It holds default launch flags for now: set `--allowedTools Grep,Glob` once instead of typing it per session.
  Flags the app sets for itself are refused with a reason, and a change applies to sessions started from then on.
- Mute or stop a session from the live strip, without leaving the project you are looking at.

### Changed

- The app reopens the way you left it: the window's size and position, and the sidebar's search, filters, date range, folds, width and scroll offset.
- The filter panel reopens as you left it, with whatever filter was on still applied.
- Folding a project or group while a filter is on lasts as long as the filter and leaves your usual folds alone underneath.
- A tab's button takes two presses: the first stops the session and leaves the tab cold and resumable, the second removes the tab.
  A cold tab still goes in one press.
- The strip is gone entirely when nothing is running, rather than saying "All clear" with a caret that could not open.
  It comes back the way you left it.
- The live strip lists what is running, wherever it is running, rather than only what is nudging.
  Marking a dot read no longer removes its row, its label counts what actually wants you ("2 of 5 need you"), and a session in a group carries that group's name.
- The strip follows the sidebar's order — your project order, pins floated — instead of reshuffling itself on every status change.
- A session with a `claude` behind it is called LIVE, not running — "running" read as a state like busy rather than as the difference between a session and a tab.
- A session that has just started, before it reports anything, shows as a quiet ring in the strip instead of an empty gap.
- The button that acts in a dialog — Save, or Delete — is filled rather than outlined, so it is the one your eye lands on.
- Status dots read as states: "Busy", "Idle", "Waiting for you", and "Not running" for a hollow one, which used to say "closed".

### Fixed

- Deleting a session while its tab was still starting left a `claude` running with nothing pointing at it.
- Projects in the switcher stayed marked when nothing under them wanted you.
- The window no longer drifts down and to the right by one title bar on each launch, and it can no longer be resized down to nothing.
- The pin, the toast close and the notification close grew by two pixels when hovered, while every other icon button held still.

## 0.2.0 — 2026-08-28

Upgrading on macOS needs one manual step this version only — see [UPGRADING.md](UPGRADING.md).

### Changed

- Starting or resuming a session shows that it is starting, instead of a black pane for the couple of seconds claude takes to appear.
- Your pins, groups, notes and open tabs are kept safe across an update: installing a different version keeps a copy of them first, and an older version can no longer discard settings a newer one wrote.

### Fixed

- Closing a tab works on macOS.
  The close button was being swallowed by the drag-to-reorder handling, which only misbehaved there.
- A session no longer stays marked as waiting for you after you answer a permission prompt.
  It goes back to busy as soon as work resumes, rather than at the end of the turn.
- The app icon shows correctly on Linux, in the Start menu and the taskbar.

## 0.1.0 — 2026-08-27

First packaged release.
Until now the app had to be run from source; there are now installable builds for macOS (Apple Silicon) and Linux.
See the README for how to install one, including the extra step macOS needs on first launch.

### Added

- Lists your `~/.claude` sessions grouped by project, with pinning, archiving, notes and custom groups, refreshed as transcripts change on disk.
- Runs several sessions at once in tabs, each an embedded terminal running the real `claude` CLI, with its approval prompts and permission modes intact.
- Shows a per-session cue for busy, idle and waiting-for-you, so a session that needs an answer is visible without opening it.
- Starts new sessions, forks an existing one, and creates sessions in a fresh git worktree.
- Restores your open tabs on launch without starting them; a tab starts when you click it, and can be stopped again while keeping its place.
