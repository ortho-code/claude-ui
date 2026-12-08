# claude-ui/github

A plugin the app ships that adds the pull requests on GitHub to the kind `pr`, which `claude-ui/pull-requests` declares and it requires.

- It reads the PRs each session links from its transcript: Claude Code's `pr-link` records, and the PRs claude posted a review or comment on with `gh`.
- It finds the PR a session created with `gh pr create`, or posted on through GraphQL or by an issue's number, by asking GitHub.
- It asks GitHub what it says of each PR with `gh`, on your own login, and says what is known of it: your role, its state, its approvals and the lines under its name.
- It runs again in a minute while any open PR's checks run, in five while any could still change, and when a window gains focus once a minute has passed.

Its options, under `plugins` › `claude-ui/github` › `options` in the app's `settings.json`:

| Option | Meaning |
|---|---|
| `ask` | `true` until you choose otherwise: ask GitHub what it says of each PR; `false` asks nothing, and each PR keeps the title GitHub last gave. Settings › Plugins has a switch for it. |
| `approvals` | How many approvals a repository's PRs need before they count as approved, such as `[{ "repository": "acme/app", "count": 2 }]`; it only raises GitHub's own bar. |
