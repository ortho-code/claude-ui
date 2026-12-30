# Sessions

The app lists your `~/.claude` sessions grouped by project, runs several of them at once in tabs with live status cues, and covers the session lifecycle: start, fork, worktree, finish and delete.
What a session's dot says, and what marks it as needing you, is in [Status and what needs you](status.md).

## The session list

- The list is read from `~/.claude`, grouped into collapsible projects, and refreshed live as transcripts change on disk.
- + New in the header starts a session in the project on show, whichever view the list shows; its ▾ starts a worktree session there or one in another folder, and in All, + New asks for the folder.
- Your own groups are sub-sections inside a project, from the groups plugin the app ships ([Plugins the app ships](shipped-plugins.md)), made empty from the project's kebab or around a session from its kebab.
  Move a session between them, rename or delete a group (its sessions stay), and start a session, a fork or a worktree session straight into one.
- Reorder projects and groups from their kebabs, fold every section away and back from one button over the list, and attach a note to any session, through the notes plugin the app ships ([Plugins the app ships](shipped-plugins.md)).
- A jump list on the project heading reaches a group without scrolling.
- The view menu under the header, which names the view on show, picks what the list shows: the app's own view, Everything, every session, finished ones among them, so a filter there reaches any session; and the views the [views plugin](shipped-plugins.md) ships: Unfinished, the sessions you have not finished, by project and group, where the list starts unless your layout's `views` lists another first; Recent, every session you have not finished, of the project on show or of all of them, in one flat list, last worked on first, each row naming its group and in All its project; Finished, by project and group; Now, under its sections; and any view of your own.
  With the views plugin switched off, the list offers Everything and your own views, and starts on Everything.
  Filters work in each, and selecting several from a row's menu.
  Open plugins folder there opens the folder your own plugins go in, which is where a view of your own goes now.
  The button beside the view menu shows the view on show in a card beside the list: its query as written, how it groups and sorts and what it puts first, or each of its sections with its own query and order, where it comes from, and your filter under it, so you can see why a filter finds nothing there.
  Which views the menu lists, and in what order, is the sessions panel's `views` in your layout file, such as `"options": { "views": ["claude-ui/views/now", "everything", "claude-ui/views/recent"] }`; without it, it lists every view, those of the plugins the app ships and the app's first ([Layout and panels](layout.md#the-panel-types)).
  In every view, a session worked on again moves to its place within a minute, never while the pointer or the focus is in the list or a menu from it is open.
- A query field, always on screen under the view menu, that searches and filters in one: words find a session by its title, first prompt, folder, group or the label or a name of a link it has, where its kind lets words search them, or a text a plugin keeps beside it, such as its note, each word anywhere and a quoted phrase whole, and by its id from the id's start or end, so a pasted id or a short form of it finds it; terms such as `is:worktree`, `has:claude-ui/notes/note` or `active:>=today-7d` filter, terms side by side must all hold, `OR` between them for either and `-` before one for not, so `is:worktree OR is:running` and `-is:worktree` say what the pills alone could not.
  A word with a colon or a parenthesis in it, such as `TODO:`, reads as a term, and one starting with `-` as not, so put it in quotes to search for it: `"TODO:"`, `"-text"`.
  The funnel at the field's end opens the filters beside the session list, over the panel next to it, or over the list when it fills the window: the pills by what they ask about, Running, one per kind of link that gives a pill, Siblings, one per plugin's field that gives one, such as Noted, Pinned, Set aside and Working, Worktree and Folder gone, and the date presets, which write their terms into the field and show on while their term is in every part of the query.
  They stay open while you type in the field or press in the list, and shut on the funnel, their × or Esc.
  A term that does not read is underlined, with why under the field, and the list is dimmed while it keeps what the last query that did showed; a query left that did not read shows nothing at the next launch until it does.
  [Queries](queries.md) has every field and value, and "Every field and the syntax", folded at the foot of the filters, a short card of them, which stays unfolded once you unfold it.
  While a filter is on, a line under it says how many sessions it shows of how many the view holds, and the funnel carries a dot.
  Clear empties the filter; Clear and close, while the filters are open, also shuts them.
- Hovering a session's row shows what it says in full, whatever the sidebar's width cuts off: its name, its line, its state, when it was last active, its links of each kind that shows them there, each with what its plugin says of it, and the lines plugins add, such as its whole note.
- A project switcher scopes the sidebar and counts the sessions in other projects that need you.
- A session whose folder is gone says so, in its row and on its tab, and refuses to start, instead of starting somewhere nobody chose; pinning, notes, finishing and deleting still work.
  A project whose folder is gone says so too, in the project switcher, on its heading and in the tab bar.
- Projects can be renamed.

## Now

A `session-view` panel showing Now ([Layout and panels](layout.md#the-panel-types)) holds what calls you and what is in hand, each session once, in the first section that takes it:
- **Running**: the sessions whose claude runs in a tab and that do not ask for you.
- **Needs you**: the sessions that ask for you now, as their dot and the project switcher's count say it, counted beside the panel's title and on its rail icon.
- **Elsewhere**, in This project only: the sessions of other projects that ask for you, then those running, a row each naming its project, every state they are in on hover.
- **Not now**: the sessions set aside, the soonest to come back first, or with reasons that do not ask for you now, read or held back by their set-aside mark; with the set-aside plugin switched off, the sessions with reasons, the last worked on first.

Its header switches between All projects, first, and This project, the project on show; a row in All names its project.
A press on a section's heading folds it, or unfolds it, until the panel goes from the layout, its options change or the app restarts.
Each row is the session list's own, with its dot, title, menu and marks, but for the pins plugin's star, the set-aside plugin's bookmark, the worktree mark and the siblings mark, and, outside Elsewhere, a line per state it is in, the first beside its marks where the session list shows the time: a reason in the words its dot's tooltip uses without "Needs you —", since the section's heading says it, and a link by what its kind calls one and its label, with what changed, then the lines plugins add there, such as until when it is set aside.
A press on a row's title, or the lines under it, opens its session, or says why it cannot when its folder is gone; the title underlines while the pointer is there.
Opening a session, from a row here or in the session list, a toast, a link or its menu, starting one, and reading an older copy of one shows its project, unless All is on show, and its tab, and does not scroll the session list to its row: Show in list, or a click on the tab on show while you type in it, finds its row there.
The rest of the row, and a mark that only shows something, such as the scheduled clock, do nothing when pressed, and a drag across the title selects its words without opening it.

## Claude tabs

The tabs are the plugin [`claude-ui/tabs`](../../bundled/plugins/claude-ui/tabs/README.md), which `plugins` in [Settings](settings.md) switches off by its name.
Switched off, there is no tab bar: a press on a session's row shows it in the terminal, the other sessions go on running out of sight, each stopped or finished from its row's menu or the bar of selecting several, a toast still says when one out of sight waits for you or is ready, and a launch puts back no tab, starting the sessions that were running again, out of sight but the one that was on show, only where `runningSessionsAtLaunch` says `start`.

- Each open session has a tab with an embedded terminal running the real `claude` CLI: a click resumes it (`claude --resume`), and new sessions start there too, named when you fork one or create a worktree.
- Several sessions are open at once; drag a tab to reorder, and open tabs cluster by group in the tab bar, where a group's name takes you to the group in the list.
- A tab selects from its name, which underlines while the pointer is there; its dot marks the session read, or unread again, while there is something to mark, and otherwise, like the rest of the tab outside its name, its menu and its button, selects nothing, and a mark on it only shows something.
  A middle-click anywhere on a tab presses its button, and a right-click opens its menu.
- On Linux, a session that already runs somewhere else, in a terminal, the Claude desktop app, another tab or another copy of the app, is not resumed in its tab, since two claudes on one session each write their own copy of it, and the copies drift apart.
  The tab says where it runs and when that claude started, and offers Start a copy, a new session that goes on from it, or Start anyway.
- The tabs are restored on the next launch, where the sessions that were running come back marked as needing you, started again too if you choose, and the rest wait.
- A tab's own button stops the session before a second press removes the tab, or marks the session finished if you choose that with the tabs plugin's option `button`, under Tabs in Settings › Plugins.
  A session that asks something on its way out, such as whether to keep its worktree, is answered in its tab, which stays until claude has gone, its dot pulsing meanwhile; one that has not gone a second later can be forced.
  A stop, close or finish claude has not left three seconds after the ask says "hasn't left" beside the session's name, and, when its tab is not on show, in a toast that stays until claude leaves and takes you to the tab.
- A tab you close or a session you mark finished can be put back from the message it leaves, with Undo; a close's message also offers Finished, and what plugins add there, such as Set aside…, for the sessions it closed, each with an Undo back to before the close.
  A tab whose claude the close or the finish ended gets claude started again by the Undo, unless `undoRunning` in [Settings](settings.md) says to bring it back without starting it; one you had stopped before comes back stopped.
- Ctrl+C over a selection, in a claude tab or a panel's shell, copies it; with nothing selected it reaches the program as before.
- The tab bar folds to one row, the row of the tab on show where there is one, from a chevron on the line under the tabs, to give the terminal the room; while a tab folded away is waiting for you, is ready and not marked read, or needs you, the chevron turns into its status dot.
- Sessions are followed the way they actually run: stopping one escalates until it has really ended, a `/clear` carries on in the same tab, group and piece of work as a new session, and a `/model` switch shows at once.
- A running session whose last turn left a task scheduled, a `/loop` wakeup or a cron of the session's own, shows a clock beside it, naming each task on hover with a cron's schedule and what a stop does to it; a tab you stopped keeps it, muted, for the crons that come back, also after a restart.

## A session's menu

- A session's kebab holds everything about it, one menu on its row, its tab and a panel's row that names it: what the session is, at its top — title, project, group, each state it is in with its dot, such as ready and needing you at once, where its dot shows only the strongest, when it was last active and on what model, when it was finished, worktree, the lines plugins add, such as the start of its note — and the actions its row and tab offer, such as open, show in list, mark read, stop, close, besides fork, new session from here, siblings, links, worktrees, what is scheduled, group, parent and finished, and what plugins add, such as Add note…, Pin in list, Set aside… and Copy session id from the plugins the app ships for them ([Plugins the app ships](shipped-plugins.md)).
- Its kebab stops a running session, and closes it or marks it finished, each in one press, also while claude is on its way out, where one pressed changes what its going does; not while it starts.
- A finished session's row has one too, with what it is, its siblings, links, worktrees and what is scheduled, its note and its id from those plugins, Reopen, unfinished, delete and select.
- What the menu holds is yours to reshape with `sessionActions` in [Settings](settings.md): its places in your order, a place of your own, items moved between places and reordered, and items hidden, the same on every surface; an item you do not name stays where it was, so one a plugin adds later shows without a change of yours.
- A project's and a group's kebab start a session there, plain or in a worktree, and a project's starts one in any of its groups, a group a filter hides included, and jumps to one of its groups or to its ungrouped sessions.

## Pieces of work

- Several sessions about one thing, such as a research, a plan, an implementation and a review, are one piece of work: one of them is its parent, the session the work hangs from, and the others are its children.
  Pieces of work are the parents plugin the app ships, `claude-ui/parents` ([Shipped plugins](shipped-plugins.md)); switched off, nothing is nested and a parent finishes alone.
  Make parent in a session's kebab, among the plugins' items, makes it one, which its row and its tab show with a hub, saying on hover how many sessions are under it; Attach to a parent, in the kebab of a session that is neither, lists the parents of its project that are not finished and puts it under the one you pick.
- New session from here, in the kebab of any session not finished, after Fork, starts a session in its project under the same piece of work: a child of it when it is a parent, of its parent when it is a child, and when it is neither it becomes the parent first.
- In Unfinished and Everything parents come first in their group, each with its children indented under it, ahead of pinned sessions; its hub counts them, and a press on the hub folds them away and back, remembered across launches.
  Other views, such as Recent, list a child as a row of its own wherever it sorts, and a search that leaves a parent out shows its children as plain rows.
- A child's row and tab carry a mark of their own in every view, saying on hover which parent it is under.
- A child sits in its parent's group: attached, it shows there, and moving the parent to another group takes its children along.
  A child cannot be moved to another group on its own, its Move to group saying it moves with its parent; Detach from parent puts it in the group it was filed in itself, which can differ from its parent's.
- A `/clear` or a fork joins the work of the session it came from: the new session becomes a child of that session's parent, or of that session when it is the parent, which stays the parent.
- Remove as parent leaves its children where they are, each its own session again, with a message whose Undo puts them back under it where it had any; a child cannot be made a parent, so a piece of work is one level deep.
- Finishing a parent finishes the sessions under it that are not finished yet, from its kebab, its tab's button, a close's message or selecting several alike: it asks first, naming them and saying how many have a tab, which close, unless the parents plugin's option `ask` in [Settings](settings.md) is off; selecting several asks anyway where a child you did not tick would finish.
  Its message comes once every claude among them has gone, with one Undo that brings them all back; one where you go on working, by typing in it, stays unfinished and is left out; making the parent unfinished later, in any way, brings back the children that finished with it, while one you had finished on its own stays finished.
- In Unfinished a parent's finished children are a "Finished N" line under it, which shows them in place, as children, and hides them again; Everything shows them as its other children.
- `is:claude-ui/parents/parent` and `is:claude-ui/parents/child` find them ([Queries](queries.md)).

## Forks and worktrees

- Fork a session (`--fork-session`) and start sessions in a fresh git worktree (`claude -w`).
- Sessions sharing a conversation show as siblings, with a fork badge and a jump list.
- A session whose transcript replaced an older copy of it, as when two claudes ran it at once in different folders, has a two-pages mark saying when the copy was replaced and how many requests it holds that the session's history lacks, while the copy sits beside the session's transcript.
  Claude Code keeps that copy for a while and then deletes it, and the mark goes with it.
- Worktree sessions file under their main repo with a badge, including sessions that entered a worktree mid-life, and a session that has since left its worktree keeps the badge, muted unless claude's newest change is in a worktree.
- A session that changed files in other checkouts than the worktree its badge names, such as a worktree it reached by path or with a `cd`, has the badge count and list them, with the worktree it names, and picking one there points the panels at it while that session is on show.

## Links from plugins

- A plugin adds a kind of link to the sessions: the app ships plugins for the pull requests a session links and the pages it published as artifacts ([Plugins the app ships](shipped-plugins.md)), and a plugin of your own, a folder in `plugins/<vendor>/` in the config folder, can add one, such as the items of a todo list that name them ([Plugins of your own](../plugins.md)).
- A kind's links show as a mark on the row counting them, a list of them on a press, an item in the session's options, and a pill under Links and a `has:` value where the plugin gives them; each opens a page, in the browser or in the Editor, or a file in the Editor at its line, and one whose file is gone reads quieter.
- A kind can say what its plugin knows of each link: the mark then takes the colour of the links where it is your turn, the line under a link says its state where its plugin places it, and a change in that state can mark the session as needing you ([Status and what needs you](status.md#what-needs-you)); on a link whose state is someone else's to act on, a further line says who it waits on.
- A link that opens a page in the Editor shows it as a tab of its own, as the file it came from is now, in a frame that runs its scripts with no way to the app and loads only from the page's own folder and below it and, for scripts, stylesheets and fonts, the hosts its kind names; the switch in its bar shows that file instead, with its changes since the session first changed it where it did, and Reload reads it again.
  A link on the page opens only a file in its folder or below it, in the same frame.
- A plugin's links are kept by the app, so they show from launch, before its script has run again.

## Finishing and setting aside

- Finished, and delete (to the OS trash); a project whose sessions are all finished stays in the list until they are deleted.
  Finished is one press on a running session too: claude is asked to leave, its tab staying for anything it asks on its way out, and the session is finished once claude has gone; Reopen, on a finished session's row and in its menu, makes it unfinished and opens it in one press, with a message whose Undo finishes it again; opening a finished sibling or a panel's link to one reopens it too.
- Set aside… in a session's kebab, from the set-aside plugin the app ships ([Plugins the app ships](shipped-plugins.md)), asks when to come back, from your own choices, a day and time you pick or whenever, and, while the notes plugin is in use, where it stands, which is the session's note, shown as a bookmark on its row and its tab, and a filter finds them; at that day and time it needs you, within the hour if the machine slept through it, and a needs-you mark from before it was set aside stays dimmed while it stays set aside, news after it too when the plugin's option `news` in Settings › Plugins says `wait`, with claude's own status, such as ready when its turn ends, showing over it.
  A claude running in its tab is asked to leave, as Stop asks, and the tab closes once it has gone, unless the plugin's option `running` says to keep the tab or to leave claude running; a message says until when, and its Undo puts it all back, claude started again included.
  The mark goes when its day comes, when you send a prompt there, when you finish the session, or with Clear set aside, which a close's message offers too.
- Selecting several sessions, in the session list a project's, a group's or a view's section's from its heading's menu, or one from its row's, puts a box on every row and heading, and a bar that marks finished, moves to a group, stops or closes the tabs of every one ticked, in one go, with one Undo for what it finishes or closes of the sessions that are not running, and after them what plugins add, such as Set aside…; among the finished sessions it makes them unfinished, or deletes them after one question for all.
  The line above counts every session ticked, says how many of them are not on show, hidden by a search, the view picked or the project picked, and a press there shows every ticked session in the list, with Back to return; each act unticks the sessions it was pressed for.
- A view's sections are changed with `views` in settings.json, such as `"views": { "claude-ui/views/now": { "sections": { "not-now": { "name": "Later" } } } }`; Settings → Sessions lists the views and what you changed of them.
- A view of your own is a `.jsonc` file in a plugin of your own, listed in its `plugin.json` under `views` and named after the plugin ([Plugins of your own](../plugins.md#views)), written as the app's are: an id, a name, a query, and either `groupBy` (`project` or `none`) with a `sort`, and with `project` `"nest": true` to nest each parent's children under it as Unfinished does, by the nesting the setting `nesting` names (a view still giving `nestUnderParents`, its older name, says to write `nest`), and `floats`, a query whose rows come first in each group, after the parents where the view nests, or in the whole list where it is flat, as `"floats": "is:claude-ui/pins/pinned"` puts pinned sessions first in Unfinished, or `sections`, each with an id, a name, a query, a `sort` and its rows' `lines` (`time`, `state` or `compact`), and on at most one of them `"counts": true`, which a `session-view` panel showing the view counts on its icon and beside its title, as Now counts Needs you.
  `{ "id": "pinned", "name": "Pinned", "query": "is:claude-ui/pins/pinned", "groupBy": "none", "sort": "activity" }` in `plugins/acme/mine/views/pinned.jsonc`, with `{ "format": 1, "version": "1.0.0", "title": "Mine", "views": ["views/pinned.jsonc"] }` as that plugin's `plugin.json`, is the pinned sessions, last worked on first; the session list offers it after the views of the plugins the app ships and its own, a plugin's in the order its `views` lists them, and a `session-view` panel with `"show": "acme/mine/pinned"` shows it ([Layout and panels](layout.md#the-panel-types)).
  It is read as you save it; a file with a mistake is left out, and Settings → Sessions says why under Views.
- The config folder's `views/` still works but is going: a view there is named by its id alone, such as `pinned`, and a note under the session list names each one read from it.
  To move one, put its file in a plugin of your own, list it in that plugin's `views`, and write its new name, such as `acme/mine/pinned`, where your layout names it.

## The history

The history, its bar, its pins and the older-copy mark on a session's row come with a plugin the app ships, [`claude-ui/history`](../../bundled/plugins/claude-ui/history/README.md), which `plugins` in [Settings](settings.md) switches off.

- A history of each session, from its transcript and laid out as claude shows it: every request, message, tool call and subagent's report since the session began, compactions included, with pins for the ones to come back to.
- A bar beside the terminal marks them all and works as the history's scrollbar, pressed or dragged, a loupe on it steps through a long session one entry at a time, and Ctrl+Shift+↑ and ↓ step between your requests.
- It opens as a drawer over the terminal, and a click on claude beside it closes it and does what it clicked there.
  Full screen in its head puts it over the whole window until you press it again, close the drawer, or go to another panel.
- A session with an older copy of its transcript has a switch in its history's head between Current and that copy, which it shows read-only, the requests the current one lacks edged; a press on the copy's mark on the row opens it there, without starting claude.

## The window

- It opens the way you left it: window size and position, the sidebar's query, folds, width and scroll offset, and the tab bar's fold.
- The window's layout is yours to arrange, with panels beside the sidebar and the terminal; see [Layout and panels](layout.md).
- Every mark is an SVG icon, clickable icons share one mark size and one hover for each kind, a borderless one turning accent blue, a bordered one filling, and radius and type come from tokens.
