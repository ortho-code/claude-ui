# Plugins the app ships

The app ships six plugins, each a project of its own with its guide, changelog and tests in its folder.
They add links, views of the session list, a panel and an opener of files the way a plugin of your own does ([Links from plugins](sessions.md#links-from-plugins)), and `plugins` in [Settings](settings.md) switches each off by its name.

| Plugin | What it adds |
|---|---|
| [`claude-ui/pull-requests`](../../bundled/plugins/claude-ui/pull-requests/README.md) | The kind of link `pr`: a PR's mark, its fields such as `pr.state:`, its needs-you types such as `pr.merged`, and the category Ready to merge. |
| [`claude-ui/github`](../../bundled/plugins/claude-ui/github/README.md) | The pull requests on GitHub a session links, and what GitHub says of each, with its options `ask` and `approvals`. |
| [`claude-ui/artifacts`](../../bundled/plugins/claude-ui/artifacts/README.md) | The pages claude published as artifacts, opened in the Editor. |
| [`claude-ui/views`](../../bundled/plugins/claude-ui/views/README.md) | The views Unfinished, Recent, Finished, Review and Now, beside the app's own Everything. |
| [`claude-ui/editor`](../../bundled/plugins/claude-ui/editor/README.md) | The Editor: a file or a link's page opened from anywhere in the window, in tabs in the drawer or in windows of its own. |
| [`claude-ui/explorer`](../../bundled/plugins/claude-ui/explorer/README.md) | The Explorer panel, `claude-ui/explorer/explorer`: a checkout's changed files, the session's files, or every file there. |
