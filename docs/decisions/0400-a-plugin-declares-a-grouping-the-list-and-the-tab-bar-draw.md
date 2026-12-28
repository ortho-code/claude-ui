# A plugin declares a grouping the list and the tab bar draw

- **Date:** 2026-12-22
- **Area:** [The groups drawn](../architecture/session-list.md#the-groups-drawn)
- **Replaces in part** [0296](0296-a-child-is-in-its-parents-group.md): a child is drawn in its parent's group, whichever grouping is drawn, rather than only kept there in the data of your own groups.
- **Partly replaced** by [0401](0401-groups-are-the-plugin-claude-ui-groups.md) on 2026-12-22: the app keeps no groups of its own to stand in for `claude-ui/groups/group`, and no item of its own for groups.
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `app.sessions.onStarted` is `app.structure.onStartedInGroup`.

## Decision

A plugin may declare in its manifest's `groupings` a level of headings between a project and its sessions, over its own data and its parts (window API 1.9): its groups a list in its own data, each with an id, a name and the folder of its project, in the order they are drawn, and each session's group an id in its part.
The session list and the tab bar draw one grouping at a time, the one the setting `grouping` names by its full name: `claude-ui/groups/group`, your own groups, which the app keeps itself until a plugin of its own declares them, unless you name another; one no plugin in force declares draws no groups.
Everything that draws groups reads them from one place: the headings and their folds, the tab bar's rows, Jump to group, a row's and a menu header's "project · group", `group:`, Show in list and the sessions file.
A child is drawn in its parent's group, whatever its own data says.
The app's items for your own groups, Move to group, New group… and a group's Rename…, Delete group and moves, are offered only while they are drawn; a fork, a `/clear`'s successor and a child attached go on being filed in your own groups' data as before, which shows only while they are drawn.
A group's heading takes a plugin's heading items, told the grouping and the group, and a session started in a plugin's group is told to that plugin through `app.sessions.onStarted` before its tab is made, so a grouping's window code loads as the window starts.
The list's first draw waits for the settings, so it is never drawn by your own groups and then regrouped.

## Why

Your own groups are to become a plugin the app ships, and the list and the tab bar are still the app's, so the groups they draw have to come from a handle any plugin can fill; declared rather than registered by code, so the first draw is already grouped, as session fields and holds are.
One grouping at a time keeps one answer to which heading a session sits under on every surface; which one is a setting, so a grouping by a story or a pull request can take its place.
Drawing a child in its parent's group keeps a piece of work under one heading without the grouping's plugin knowing of parents.

## Turned down

- A grouping registered by window code: the list would draw ungrouped at every start and then regroup, or wait on a plugin's code.
- Every grouping in force drawn, one inside another: no second grouping to try it on.
- A view naming its own grouping: additive later, with Group by in the view menu.
- `<grouping>:` as a field of each grouping: it comes with the groups plugin, which names `group:` by its full name.
