# Plugins the app ships

The app ships twelve plugins, each a project of its own with its guide, changelog and tests in its folder.
They add links, views of the session list, a panel, an opener of files, items in a session's menu, your own groups of a project's sessions, a note, a pin and a set-aside mark on a session, and the history beside claude's terminal the way a plugin of your own does ([Links from plugins](sessions.md#links-from-plugins)), and `plugins` in [Settings](settings.md) switches each off by its name.

| Plugin | What it adds |
|---|---|
| [`claude-ui/pull-requests`](../../bundled/plugins/claude-ui/pull-requests/README.md) | The kind of link `claude-ui/pull-requests/pr`: a PR's mark, its fields such as `claude-ui/pull-requests/pr.state:`, its needs-you types such as `claude-ui/pull-requests/pr.merged`, and the category Ready to merge, `claude-ui/pull-requests/ready-to-merge`. |
| [`claude-ui/github`](../../bundled/plugins/claude-ui/github/README.md) | The pull requests on GitHub a session links, and what GitHub says of each, with its options `ask` and `approvals`. |
| [`claude-ui/artifacts`](../../bundled/plugins/claude-ui/artifacts/README.md) | The pages claude published as artifacts, opened in the Editor. |
| [`claude-ui/views`](../../bundled/plugins/claude-ui/views/README.md) | The views Unfinished, Recent, Finished and Now, beside the app's own Everything. |
| [`claude-ui/editor`](../../bundled/plugins/claude-ui/editor/README.md) | The Editor: a file or a link's page opened from anywhere in the window, in tabs in the drawer or in windows of its own. |
| [`claude-ui/explorer`](../../bundled/plugins/claude-ui/explorer/README.md) | The Explorer panel, `claude-ui/explorer/explorer`: a checkout's changed files, the session's files, or every file there. |
| [`claude-ui/copy-session-id`](../../bundled/plugins/claude-ui/copy-session-id/README.md) | Copy session id in a session's menu, on every surface and on a finished session's menu too. |
| [`claude-ui/notes`](../../bundled/plugins/claude-ui/notes/README.md) | A note on a session: Add note… in its menu, its mark on the row with the note on hover, `has:claude-ui/notes/note` and the Noted pill, and Set aside…'s line of where a session stands. |
| [`claude-ui/pins`](../../bundled/plugins/claude-ui/pins/README.md) | A pin on a session: a star at the end of its row and Pin in list in its menu, `is:claude-ui/pins/pinned` and the Pinned pill, which Unfinished floats to the top of each group. |
| [`claude-ui/history`](../../bundled/plugins/claude-ui/history/README.md) | The history of a session beside claude's terminal, with pins, its bar and its older copies, and the older-copy mark on a session's row. |
| [`claude-ui/set-aside`](../../bundled/plugins/claude-ui/set-aside/README.md) | A session put away until a day or whenever: Set aside… in its menu, in the bar of selecting several and on a close's message, Clear set aside in its menu and on a close's message, its bookmark on the row and the tab, what it needed you for held back meanwhile, and the reminder `claude-ui/set-aside/reminder` when its day comes; `is:claude-ui/set-aside/set-aside` and the Set aside pill, `claude-ui/set-aside/due:` and the sort `claude-ui/set-aside/due`, which Now's Not now uses; its options `running`, `news`, `choices` and `time`. |
| [`claude-ui/groups`](../../bundled/plugins/claude-ui/groups/README.md) | Your own groups of a project's sessions: a heading each in the session list and a row each in the tab bar, Move to group in a session's menu and the bar of selecting several, New group… on a project's heading, Rename…, Delete group and the moves on a group's, and `claude-ui/groups/group:` in a query. |
