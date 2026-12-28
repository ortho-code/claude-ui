# A panel row names its PR as any link

- **Date:** 2026-12-28
- **Area:** [Sessions](../architecture/sessions.md#reading-sessions)
- **Replaces in part** [0323](0323-a-panel-row-holds-a-session-to-a-plugins-link.md): a PR is given by `link`, as a link of any kind is, and `pr` is going.
- **Replaces in part** [0327](0327-the-sessions-file-gives-each-sessions-links.md): a row's `session.pr` is read until a later release only.

## Decision

A row's `session` names its PR as `link`, of kind `claude-ui/pull-requests/pr`, as it names a link of any other plugin's kind.
`pr` is read as that link until a later release, and the panel says so in a note.
What a panel drawn by a plugin's window code asks a session with (`startSession`) names its links in `links` alone.

## Why

PRs are a plugin's links now, so a field for them alone made the app's list contract know one plugin, and said a second way what `link` says.
The last release read `pr` and no `link`, so a row's `pr` written for it keeps working for now.

## Turned down

- Dropping `pr` at once: a field of a list that a build does not know is ignored without a word, so a session would start without its PR and nothing would say why.
