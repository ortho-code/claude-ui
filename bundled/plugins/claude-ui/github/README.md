# claude-ui/github

A plugin the app ships that adds the pull requests on GitHub to the kind `pr`, which `claude-ui/pull-requests` declares and it requires; what a PR's mark, fields and needs-you types do is in that plugin's [README](../pull-requests/README.md).

`plugins` in the app's `settings.json` switches it off by its name, `claude-ui/github`.

## The PRs it links

- The PRs Claude Code records in a session's transcript.
- Those claude posted a review or comment on with a `gh` command naming the PR's repository or its page, and, within 30 days, a comment on its conversation posted by the PR's number as for an issue, or a review or comment posted through GitHub's GraphQL naming it by its id.
- One it created with `gh pr create` naming the repository and the branch, also when its output was cut short, and with `--web` once you have submitted it in the browser, within 30 days.
- The one a panel row's `session` action names with `pr`.

Each PR is listed by its number and title, with its repository under it; until GitHub has given a title, by its number alone, and from launch by the title it last gave.
Search finds a session by a PR's number or words of the title GitHub last gave, and, once GitHub has answered for the PR or while asking is off, by its `owner/repo#number`, as `pr:` with a number or `owner/repo#number` does.

## What it says of each PR

It asks GitHub what it says of each PR with `gh`, on your own login, while `ask` is on, and says what is known of it: your role, its state, its approvals, when it merged or closed or since when it is open, and, where it is not yours, who opened it and whether you review it.
Without an answer, no PR has a known state or role, so the marks keep the accent and no PR marks a session as needing you.
It runs again in a minute while any open PR's checks run, in five while any could still change or a PR is still to be found, and when a window gains focus once a minute has passed.

## Its options

Under `plugins` › `claude-ui/github` › `options` in the app's `settings.json`:

| Option | Meaning |
|---|---|
| `ask` | `true` until you choose otherwise: ask GitHub what it says of each PR your sessions link, so each PR's mark takes its colour and a session is marked as needing you when one of its PRs changes, such as merged or changes requested. `false` asks nothing: the marks keep one colour, each PR keeps the title GitHub last gave and no PR marks a session, and a change made while it was off marks once it is on again. Settings › Plugins has a switch for it. |
| `approvals` | How many approvals a repository's PRs need before they count as approved, such as `[{ "repository": "acme/app", "count": 2 }]` for a team that merges on two where GitHub asks one, each a whole number, 1 or more, the repository matching in any case. |

A PR counts as approved when GitHub says so and, in a repository `approvals` names, once that many reviewers with write access approve: only then is its mark green and is a session marked for it, and its line says its count, such as "1 of 2 approvals".
A change to the number can mark: a PR the new number makes approved marks as if GitHub had just approved it.
A `settings.json` from before these were the plugin's has its `prStatus` and `approvals` moved into them once.
