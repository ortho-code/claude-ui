# claude-ui/pull-requests

A plugin the app ships that declares the kind of link `claude-ui/pull-requests/pr` and prints no links: a forge plugin, such as `claude-ui/github`, requires it and adds the pull requests it knows to it.

It takes no options; `plugins` in the app's `settings.json` switches it off by its name, `claude-ui/pull-requests`, and every plugin requiring it with it.

## What it shows

- The PRs a session links show as a mark on its row that counts them and lists them on a press, and as PRs in the session's options, each opening its page in the browser; the PR pill and `has:claude-ui/pull-requests/pr` find the sessions with one.
- The mark takes the colour of what the forge says of them where it is your turn: changes requested, failing checks or a merge conflict, ready to merge, new commits since your review or your review asked, all merged or closed; each PR the forge told of says its state on the line under it.
- Whose turn follows the roles of its needs-you types (below): as shipped, a conflict, failing checks, changes requested and approved colour only your own PRs, and someone else's PR keeps the accent, with a line under it saying who it waits on, "waiting on the author"; a PR you review with new commits or your review asked takes the colour of that type's needs-you mark.
- `is:ready-to-finish` holds for a session that links a PR when every PR it links is merged or closed, as its forge says.

## Its fields

| Field | Values | Holds for a session that |
|---|---|---|
| `claude-ui/pull-requests/pr:` | `own`, `reviewing`, `other`, or a PR's key or a name its forge gives it | links a PR you wrote, review or are asked to, or neither; or that PR |
| `claude-ui/pull-requests/pr.state:` | `open`, `draft`, `merged`, `closed`, `changes-requested`, `approved`, `checks-failed`, `checks-running`, `conflict`, `new-commits`, `review-asked`, `review-required` | links a PR in that state, as its forge says it: `approved` by as many as its repository needs, `review-required` one that awaits the reviews its repository needs, `new-commits` one you reviewed that has commits since, `review-asked` one whose request for your review stands |
| `claude-ui/pull-requests/pr.forge:` | `github`, `bitbucket` | links a PR on that forge |

A PR's role, state and names are what its forge knows of it: a PR the forge says nothing of matches `claude-ui/pull-requests/pr:` only by its key.

## Its needs-you types

It carries the category `claude-ui/pull-requests/ready-to-merge`, Ready to merge, placed after the app's Back to work; the others are the app's.
Each type is named by the plugin's full name and the id in its file, `claude-ui/pull-requests/` before the `pr.…` below, wherever it is named: `needsYou`, `looks` and `strength` in `settings.json`, and `needs:` in a query.

| Category | Types |
|---|---|
| `back-to-work` | `pr.checks-failed`, `pr.conflict`, `pr.changes-requested` |
| `claude-ui/pull-requests/ready-to-merge` | `pr.approved` |
| `look-again` | `pr.reopened`, `pr.new-commits` (a PR you reviewed moved on from the commit you reviewed), `pr.review-requested` (your review was asked) |
| `finish-up` | `pr.merged`, `pr.closed` |

Failing checks, a conflict and changes requested go by themselves once the forge no longer says them, such as when the checks run again; the rest stay until you act on the session.
A type fires only for the `roles` it lists, your role on the PR: `"own"` for yours, `"reviewing"` for someone else's you reviewed or are asked to review, and `"other"` for someone else's with neither.
Failing checks, a conflict, changes requested and approved fire for `["own"]`, since on someone else's PR they are its author's to act on; new commits since your review and your review asked fire for `["reviewing"]`; reopened, merged and closed fire for all three.
New commits since your review mark once per review: a second push before you review again marks nothing more.

`needsYou` in the app's `settings.json` changes them by their full names, as it changes the app's own by theirs:

```jsonc
"needsYou": {
  // A merge doesn't need me here: follow-ups come with their own PRs.
  "claude-ui/pull-requests/pr.merged": { "enabled": false },
  // A conflict on a draft can wait until I mark it ready.
  "claude-ui/pull-requests/pr.conflict": { "when": "claude-ui/pull-requests/pr.state:conflict -claude-ui/pull-requests/pr.state:draft" },
  // Mark me when a PR I review is ready to merge too.
  "claude-ui/pull-requests/pr.approved": { "roles": ["own", "reviewing"] }
}
```

`pr.reopened` is `"when": "claude-ui/pull-requests/pr.state:open"` with `"from": "claude-ui/pull-requests/pr.state:closed"`: the PR must have been closed first.
A change to a type marks nothing by itself: only a PR that comes into the state afterwards does.

## How it works

**A PR changing in a way that needs you marks every session that links it** ([decided 2026-10-29](../../../../docs/decisions/0135-a-changing-pr-marks-every-session-that-links-it.md)), as needing you with its changes as its reason, by the one marking every plugin's kind has ([§ Status cues](../../../../docs/architecture/status-cues.md#status-cues)): each PR type is a file in this plugin's `needs-you/`, listed in its `plugin.json`, a query over the PR, `claude-ui/pull-requests/pr.state:checks-failed` and the like, and a PR starting to match one marks it ([decided 2026-12-05](../../../../docs/decisions/0314-needs-you-types-are-queries.md)) — checks failing, a merge conflict, changes requested, an approved review, commits since your review, your review asked, merged or closed — every one of them where several come in one run, in the order the kind's standing names their types, so an approval that comes with failing checks is not lost once they pass; and a closed PR open again, as `reopened` (`from: "claude-ui/pull-requests/pr.state:closed"`), with everything it holds then, since a closed PR matched none of it.
Each state is a query of its own rather than the PR's words, which name only the strongest.
So an approved PR whose checks run again after a push and pass marks nothing, and being a draft, checks running or a review required never mark by themselves, being noise for a session parked to wait; a draft whose checks fail marks as any PR does.
Every session not finished is marked, running or not, since claude working or asking shows over the mark anyway and your next prompt there settles it; a finished one is done.
Failing checks, a conflict and changes requested settle when they stop matching (`"settles": "stops-matching"`), so a forge taking them back settles them; the other types stay until you act.
**A change marks only where its type fires for your role on the PR** (`roles` in the type's file, [decided 2026-11-06](../../../../docs/decisions/0175-a-pr-change-marks-only-for-the-roles-its-type-lists.md)): failing checks, a conflict, changes requested and approved ask the author to act, so as shipped they fire on your own PRs alone; new commits since your review and your review asked fire for a PR you review; reopened, merged and closed fire for every role.
The roles are the type file's, changed by id like any field, so a reviewer who wants a PR they review to say it is ready to merge adds `"reviewing"` to `claude-ui/pull-requests/pr.approved` ([decided 2026-11-06](../../../../docs/decisions/0176-a-pr-types-roles-are-changed-in-its-file.md)), and its `when` is changed the same way.
A PR seen for the first time marks nothing, whatever it holds, and the kind's first look marks only the sessions set aside to wait, as every kind's does ([decided 2026-10-29](../../../../docs/decisions/0145-the-first-run-marks-only-sessions-set-aside-to-wait.md)).

**A PR's colour is its kind's standing** (`standing` in this plugin's manifest, [§ Links](../../../../docs/architecture/sessions.md#links)), in the tone words a list panel's rows use, never a palette of its own ([decided 2026-10-22](../../../../docs/decisions/0102-pr-colours-come-from-the-list-tone-words.md)): red (`danger`) for failing checks or a merge conflict, yellow (`attention`) for changes requested, green (`positive`) when approved, not a draft, with its checks passed or none and its forge having worked out that it does not conflict, the accent (`normal`) for any other open PR — waiting on a review or its checks, a draft, or not yet known to conflict or not — and grey (`muted`) once merged or closed; a PR with no status, or while its forge cannot tell, takes no colour of its own: its mark keeps the accent and its dot in the list is hollow.
Yellow and green mean what they mean on a session's dot beside it on the row, something asking you and done with your move next; red is what a failed panel run's dot shows, something gone wrong.
**A state colours a PR only where it is your turn** ([decided 2026-11-11](../../../../docs/decisions/0208-a-prs-colour-follows-whose-turn-it-is.md)): a standing rule naming a type colours only where that type fires for your role on the PR, as it would mark a session, so as shipped a conflict, failing checks, changes requested and approved colour only your own PRs, and the PR takes the first such rule that holds.
One that is someone else's to act on leaves it the accent, its words saying who it waits on (`waitsOn`), "waiting on the author" on someone else's PR, "waiting on the reviewers" on yours; while your role is not known, nothing colours it.
A PR you review with commits since your review, or your review asked, is yours to review again (`again`): it takes the colour of that needs-you type's look.
A session's mark takes whatever most needs a person among its PRs, so it is grey only once every one is merged or closed; its tooltip counts the PRs that set its colour by state, or by who they wait on, and its list and the session's options lead each PR with a dot in its colour and the lines its forge gives under it, its state or who it waits on among them.
