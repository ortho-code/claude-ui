# claude-ui/groups

A plugin the app ships: your own groups of a project's sessions, such as Reviews or Later, a heading each between the project and its sessions in the session list, and a row each in the tab bar.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/groups`, and its groups stay kept for when it is switched on again; while it is off, the list draws no groups.

## What it adds

- **Your groups**, as the app's setting `grouping` draws them, `claude-ui/groups/group` until you name another: a group's heading in the session list, its sessions under it, an empty one too, and a row of its tabs in the tab bar.
- **Move to group** in a session's menu and the bar of selecting several: the project's groups, the one the sessions are in ticked, None, and New group…; on a child of a parent it is unavailable, since a child is drawn in its parent's group and moves with it, and the bar leaves the children among the ticked sessions out.
- **New group…** on a project's heading, which makes an empty one at the top of the project and takes the list to it, or, while a filter hides empty groups, says so.
- **Rename…**, **Delete group** and the moves, Move to top, Move up, Move down and Move to bottom, on a group's heading; deleting a group puts its sessions back under the project, and asks nothing, since no session is lost.
- **`claude-ui/groups/group:`** in a query, a session whose group's name holds the text, which free words search too.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since a session started in one of its groups is told to it at once, to be filed there.
Its groups are its own data, kept by the app (`app.data`), each `{ "id", "name", "project" }` in the order they are drawn; a session's group is its part beside the session (`app.sessionData`), `{ "group" }`, so it goes when the session is deleted.
The manifest declares the grouping `group` over them, which the list and the tab bar draw from the window's first draw and which gives the query its field; its items are actions in the `organise` place and on the headings, through `app.actions`.
A session started in a group, from its heading's + or New session in group, is filed there as the app tells of it (`app.structure.onStartedInGroup`), and a fork, a `/clear`'s successor and a session started from another in the group the session it goes on from is drawn in, a child's its parent's (`app.sessions.onContinued`).
Groups the app kept itself before it shipped this plugin moved into it at the first launch of that release.
