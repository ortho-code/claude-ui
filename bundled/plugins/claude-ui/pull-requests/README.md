# claude-ui/pull-requests

A plugin the app ships that declares the kind of link `pr` and prints no links: a forge plugin, such as `claude-ui/github`, requires it and adds the pull requests it knows to it.

- Its kind's roles, `own`, `reviewing` and `other`, and its fields, `pr.state:` and `pr.forge:`, which the query field reads.
- Its standing, which colours a PR by its state where it is your turn.
- Nine needs-you types in `needs-you/`, which mark a session when a PR it links changes in a way that needs you, such as `pr.checks-failed` and `pr.merged`.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/pull-requests`, and every plugin requiring it with it.
