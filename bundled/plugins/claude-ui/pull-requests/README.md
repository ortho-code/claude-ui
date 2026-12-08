# claude-ui/pull-requests

A plugin the app ships that declares the kind of link `pr` and prints no links: a forge plugin, such as `claude-ui/github`, requires it and adds the pull requests it knows to it.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/pull-requests`, and every plugin requiring it with it.

## What it shows

- The PRs a session links show as a mark on its row that counts them and lists them on a press, and as PRs in the session's options, each opening its page in the browser; the PR pill and `has:pr` find the sessions with one.
- The mark takes the colour of what the forge says of them where it is your turn: changes requested, failing checks or a merge conflict, ready to merge, new commits since your review or your review asked, all merged or closed; each PR the forge told of says its state on the line under it.
- Whose turn follows the roles of its needs-you types (below): as shipped, a conflict, failing checks, changes requested and approved colour only your own PRs, and someone else's PR keeps the accent, with a line under it saying who it waits on, "waiting on the author"; a PR you review with new commits or your review asked takes the colour of that type's needs-you mark.
- `is:ready-to-finish` holds for a session that links a PR when every PR it links is merged or closed, as its forge says.

## Its fields

| Field | Values | Holds for a session that |
|---|---|---|
| `pr:` | `own`, `reviewing`, `other`, or a PR's key or a name its forge gives it | links a PR you wrote, review or are asked to, or neither; or that PR |
| `pr.state:` | `open`, `draft`, `merged`, `closed`, `changes-requested`, `approved`, `checks-failed`, `checks-running`, `conflict`, `new-commits`, `review-asked`, `review-required` | links a PR in that state, as its forge says it: `approved` by as many as its repository needs, `review-required` one that awaits the reviews its repository needs, `new-commits` one you reviewed that has commits since, `review-asked` one whose request for your review stands |
| `pr.forge:` | `github`, `bitbucket` | links a PR on that forge |

A PR's role, state and names are what its forge knows of it: a PR the forge says nothing of matches `pr:` only by its key.

## Its needs-you types

| Category | Types |
|---|---|
| `back-to-work` | `pr.checks-failed`, `pr.conflict`, `pr.changes-requested` |
| `ready-to-merge` | `pr.approved` |
| `look-again` | `pr.reopened`, `pr.new-commits` (a PR you reviewed moved on from the commit you reviewed), `pr.review-requested` (your review was asked) |
| `finish-up` | `pr.merged`, `pr.closed` |

Failing checks, a conflict and changes requested go by themselves once the forge no longer says them, such as when the checks run again; the rest stay until you act on the session.
A type fires only for the `roles` it lists, your role on the PR: `"own"` for yours, `"reviewing"` for someone else's you reviewed or are asked to review, and `"other"` for someone else's with neither.
Failing checks, a conflict, changes requested and approved fire for `["own"]`, since on someone else's PR they are its author's to act on; new commits since your review and your review asked fire for `["reviewing"]`; reopened, merged and closed fire for all three.
New commits since your review mark once per review: a second push before you review again marks nothing more.

`needsYou` in the app's `settings.json` changes them by their id, as it changes the app's own:

```jsonc
"needsYou": {
  // A merge doesn't need me here: follow-ups come with their own PRs.
  "pr.merged": { "enabled": false },
  // A conflict on a draft can wait until I mark it ready.
  "pr.conflict": { "when": "pr.state:conflict -pr.state:draft" },
  // Mark me when a PR I review is ready to merge too.
  "pr.approved": { "roles": ["own", "reviewing"] }
}
```

`pr.reopened` is `"when": "pr.state:open"` with `"from": "pr.state:closed"`: the PR must have been closed first.
A change to a type marks nothing by itself: only a PR that comes into the state afterwards does.
