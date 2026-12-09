# Plugins the app ships

The app ships three plugins, each a project of its own with its guide, changelog and tests in its folder.
They add links to the sessions the way a plugin of your own does ([Links from plugins](sessions.md#links-from-plugins)), and `plugins` in [Settings](settings.md) switches each off by its name.

| Plugin | What it adds |
|---|---|
| [`claude-ui/pull-requests`](../../bundled/plugins/claude-ui/pull-requests/README.md) | The kind of link `pr`: a PR's mark, its fields such as `pr.state:`, its needs-you types such as `pr.merged`, and the category Ready to merge. |
| [`claude-ui/github`](../../bundled/plugins/claude-ui/github/README.md) | The pull requests on GitHub a session links, and what GitHub says of each, with its options `ask` and `approvals`. |
| [`claude-ui/artifacts`](../../bundled/plugins/claude-ui/artifacts/README.md) | The pages claude published with its Artifact tool, opened in the Editor. |
