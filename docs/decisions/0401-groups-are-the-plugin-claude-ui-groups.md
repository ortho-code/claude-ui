# Groups are the plugin `claude-ui/groups`

- **Date:** 2026-12-22
- **Area:** [The groups drawn](../architecture/session-list.md#the-groups-drawn)
- **Replaces in part** [0296](0296-a-child-is-in-its-parents-group.md): a child moved alone to another group is no longer detached; its Move to group is unavailable, since it is drawn in its parent's group, and Detach from parent puts it back in the group its own data names.
- **Replaces in part** [0400](0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md): the app keeps no groups of its own to stand in for `claude-ui/groups/group`, and no item of its own for groups.
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `showGroup` is `app.structure.revealGroup`.

## Decision

Your own groups are the plugin `claude-ui/groups`, which the app ships, switched off by its name in `plugins`: it declares the grouping `claude-ui/groups/group`, the one the list and the tab bar draw unless the setting `grouping` names another, its groups in its own data and each session's group in its part beside the session.
Its window code loads as the window starts and adds Move to group to a session's menu and the bar of selecting several, New group… to a project's heading, and Rename…, Delete group and the moves to a group's, those only while its grouping is the one drawn (`app.sessions.groupingDrawn`); it files a session started in one of its groups, a fork, a `/clear`'s successor and a session started from another in the group of the one it goes on from.
`group:` is `claude-ui/groups/group:`, the field each grouping in force gives by its full name, and Move to group in `sessionActions` is `claude-ui/groups/move`.
The app keeps only what any plugin is handed: a grouping's declaration and drawing, a query field per grouping, a session's `nestedUnder`, a tick and a rule in a menu, a toast, `showGroup`, and whether a filter narrows the list where a heading's items are asked for.

What the app kept of groups moves once at the first launch: `meta.json`'s `groups` into the plugin's own data and `groupOf` into its parts, the ids kept, so a fold still names its group; `meta.json` keeps them as they were, never written again, so a build from before finds them; and the two names, renamed where `settings.json` and the filter you left typed name them.
What a user sees change: Move to group sits among the plugins' items, after the parent items; on a child it is unavailable, where it moved the child and detached it; New group… and Rename… name the project by its folder.

## Why

Groups shape the list's headings and the tab bar's rows, which the grouping handle now holds for any plugin ([0400](0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md)), and no step in a session's life the app takes depends on a group: a fork, a clear and a new session only file the new session where another was, which the plugin hears.
So your groups stand for their user as any plugin does: switched off, or replaced by a grouping of their own built on the same handles.

## Turned down

- Keeping groups the app's own, as finishing and needs-you are: no core event needs them, and the handle they need is general.
- A child moved alone still detached, as before: the groups plugin would have to know parents, which O5 of the plan keeps apart.
- The groups plugin's items offered while another grouping is drawn: they would file sessions in groups nobody sees.
