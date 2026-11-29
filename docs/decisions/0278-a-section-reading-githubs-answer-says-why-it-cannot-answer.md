# A section reading GitHub's answer says why it cannot answer

- **Date:** 2026-11-28
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)

## Decision

Any section of a view whose query reads what GitHub says of a PR says on its heading why it cannot answer, while a session the view looks at links a PR: PR status off in Settings, GitHub's ask failed, or its first answer not in yet.
Which terms read it is said by the field that answers them, per value: `pr.state:` and `is:ready-to-finish` do, and `pr:` with a role does while `pr:` with a number or a repository does not.
The review's Ready to finish is no longer a case of its own: it says so because its query reads GitHub's answer, and its words name the PRs' state rather than "settled".

## Why

A section that cannot be answered and shows nothing reads as "nothing holds", which the principle Failures show rules out; with views a person writes, any section can ask what GitHub says, not only the review's.
The field knows what it reads, so a new field that reads a forge's answer brings the note along, rather than a list of section ids or terms kept beside it.

## Turned down

- The note on Ready to finish alone, by its id: a view of yours asking `pr.state:merged` would stand empty while PR status is off.
- Leaving the note out with the review's other extras: the review going away as a moment does not make an unanswerable section answerable.
