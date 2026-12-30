# claude-ui/github

A plugin the app ships that adds the pull requests on GitHub to the kind `claude-ui/pull-requests/pr`, which `claude-ui/pull-requests` declares and it requires; what a PR's mark, fields and needs-you types do is in that plugin's [README](../pull-requests/README.md).

`plugins` in the app's `settings.json` switches it off by its name, `claude-ui/github`.

## The PRs it links

- The PRs Claude Code records in a session's transcript.
- Those claude posted a review or comment on with a `gh` command naming the PR's repository or its page, and, within 30 days, a comment on its conversation posted by the PR's number as for an issue, or a review or comment posted through GitHub's GraphQL naming it by its id.
- One it created with `gh pr create` naming the repository and the branch, also when its output was cut short, and with `--web` once you have submitted it in the browser, within 30 days.
- The one a panel row's `session` action names as its `link`.

Each PR is listed by its number and title, with its repository under it; until GitHub has given a title, by its number alone, and from launch by the title it last gave.
Search finds a session by a PR's number or words of the title GitHub last gave, and, once GitHub has answered for the PR or while asking is off, by its `owner/repo#number`, as `claude-ui/pull-requests/pr:` with a number or `owner/repo#number` does.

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

## How it works

**A session's PRs come from its transcript** ([decided 2026-12-08](../../../../docs/decisions/0328-prs-are-plugins-the-app-ships.md)), as links of the kind `claude-ui/pull-requests/pr` that the pull-requests plugin declares, which it requires ([§ Links](../../../../docs/architecture/sessions.md#links)): Claude Code writes a `pr-link` record naming a PR's repository, number and page, and writes the same one again and again through a session, so each is kept once, in the order first linked (`transcript.ts`), and drawn as a mark on the row that lists them.
A record says the PR is linked to the session, not who opened it, so the mark says "linked": over one machine's transcripts (2026-10-14), 96 of the 98 PRs linked were the user's own, and the other two a colleague's that a session worked on.
A fork's transcript copies none of its parent's records, but in four of the five families there with a PR, the fork's opening records link its parent's PR afresh, so a fork tends to show its parent's PR from the start.
Claude Code links no PR for a review posted on it, nor for a comment posted through `gh api`, so the plugin also links the PR of each one claude posts (`posted.ts`): `gh pr review|comment` naming the repository with `--repo` or the PR by its URL, and a `gh api` POST, given as the method or implied by a body, to `repos/<owner>/<repo>/pulls/<number>/reviews` or `…/comments`.
Each invocation in a command is judged on its own, split at the shell's separators outside quotes, subshells and substitutions included, with heredoc bodies left out, so a `-f` in one invocation never makes a read in another a post, and `gh` counts only as the command an invocation runs, which stands after the shell's words that open a command (`if`, `then`, `do`, `!`, `{`, `time` and the like) and its environment assignments.
A substitution inside double quotes stays part of its word, so a `gh` command run there, or a heredoc it opens, is not read.
A PR named by a bare number names no repository, and is left out rather than guessed from the folder's remotes, which `gh` chooses among by rules of its own; over 30 days' transcripts here (2026-11-07), 88 of 89 posts named it.
**A PR a session created is looked for, then linked as the plugin's own** ([decided 2026-11-11](../../../../docs/decisions/0209-a-pr-opened-in-the-browser-is-looked-for-by-its-branch.md), [widened 2026-11-23](../../../../docs/decisions/0250-every-created-pr-is-looked-for-by-its-branch.md)): `gh pr create --web` prints no PR, and Claude Code links a PR created without it only when the command's output still holds its address, which a filter can cut away, as a `tail` shorter than the lines `gh` prints after the address does, so the plugin keeps each `gh pr create` that names both `--repo` and `--head`, with or without `--web`, with its time (`prCreates`), and looks for it on each of its runs (`find.ts`) for 30 days after the command, until found, running again within five minutes while any is still to find.
A PR Claude Code linked as well is the same PR, and shows once.
GitHub is asked for the newest PRs made from that branch in that repository, and the newest made after the command ran is taken, a minute's slack for the clock, from the fork the head names before its colon where it names one, so an older PR of a reused branch is never linked; the one found is kept in the plugin's data folder (`found.json`) as the session's for as long as the session is listed, and printed among its links.
A command that leaves the repository or the branch to the checkout names nothing sure, and is left out, as a bare PR number is.
**A review or comment posted through GraphQL is looked for the same way** ([decided 2026-11-18](../../../../docs/decisions/0233-a-review-posted-through-graphql-is-found-by-its-id.md)): its mutation names only an id, of a review, a review thread, a review comment or a PR, so the plugin keeps the ids of a `gh api graphql` call whose query names a mutation that posts, `addPullRequestReview`, `addPullRequestReviewThread`, `addPullRequestReviewThreadReply`, `addPullRequestReviewComment` (which GitHub deprecates), `submitPullRequestReview` or `addComment`, with its time (`postedNodes`), and asks GitHub which PR each belongs to, linking it as for a created PR.
A field whose whole value is a shell variable, `$NAME` or `${NAME}`, is read through a plain `NAME=value` assignment anywhere in the same command, so a query or an id kept in a variable before the call is read; one the command does not set, one set with `export`, `local` or `declare`, a variable inside a longer value, or a body given with `--input`, is not.
GitHub answers an id it does not know, or a word that only looks like one, with nothing beside the others, so such a word in a comment's body costs nothing; resolving a thread, which posts nothing, links nothing, as a REST call that does not post.
**A comment posted by number is linked when GitHub says it is on a PR** ([decided 2026-11-23](../../../../docs/decisions/0251-a-comment-posted-by-number-links-the-pr-it-is-on.md)): GitHub numbers issues and PRs from one count and takes a PR's conversation comments under the issue's endpoint, so a `gh api` POST to `repos/<owner>/<repo>/issues/<number>/comments`, or a `gh issue comment` naming the repository with `--repo` or the issue by its page, may be on either; the plugin keeps each repository and number with its time (`postedNumbers`), and asks GitHub whether it is an issue or a PR, linking a PR as for a created one.
An issue links nothing, and the plugin keeps that it is none, so it is asked about no more until the session comments on it again; a number GitHub does not know is asked again, as an unknown id is.
A PR is kept once whatever its repository's capitals, the spelling first seen kept, since Claude Code's records and the commands claude runs spell one repository both ways.
The same holds across sessions: a PR's key is its host and reference in lower case, `github.com/acme/app#7` (`keyOf`, `prs.ts`), as GitHub reads it, so a PR two sessions spell differently is asked once and seen once, and its change marks both.
A panel row's `session` action that names a PR holds the new session to it, and the plugin prints a held link whose address is a GitHub pull request page, before the PRs the transcript links.
What a PR's state is, open or merged, is not in the record, so the plugin asks GitHub.

**What GitHub says of a PR is asked with `gh`**: the plugin runs `gh api graphql` (`ask.ts`) on the person's own `gh` login, so neither it nor the app keeps a token.
It asks in two steps, because asking more than a PR's state is slow (measured 2026-10-21, 103 PRs in one repository: 25 PRs with every field took 3.4–4.1 s, the state alone of all 103 under one): a PR not known yet, or closed, is asked its state, and one known to be open every field.
Both asks also ask what your role is told from, whether you wrote it, your latest review and a request for your review, so a merged PR has a role too, and its title and author, the author's name only for a person, since a bot has none, and when it was created, merged and closed, so a PR that settles has its date from the ask that sees it settled (not measured for time; a few bytes per PR); the open-PR ask adds its head and each reviewer's latest review (`latestOpinionatedReviews`, asked for reviewers with write access, which on the PRs linked on 2026-11-06 held only approvals and requests for changes), which give the approvals and whether new commits came since your review.
Measured 2026-11-06 on the PRs linked then: the open-PR ask was no slower at 25 PRs with these fields, and 100 PRs asked their state, whether you wrote them, and your latest review's id and state answered in 1.5–1.7 s, three times of three.
A pending review of yours counts as none, since it is not submitted; whether GitHub gives one as your latest review is not known, as no linked PR had one.
What GitHub last said of each PR is kept in the plugin's data folder (`seen.json`), a PR no session links any more left out, and a merged PR is not asked again, a launch included ([decided 2026-12-08](../../../../docs/decisions/0328-prs-are-plugins-the-app-ships.md)).
A request with no answer — no `gh`, no login, offline, or still going after 25 seconds, when it is stopped — stops the requests after it in that step, finding or asking.
Where it was asking, the plugin says why as its problem, which a PR's mark and a section reading a PR's state show in place of what GitHub said, since a status that may be stale should colour nothing; where it was finding, it says why in the app's log, and what GitHub said still shows where asking then works.

**The plugin runs again when it says** (`next=`, `nextRun` in `known.ts`): in a minute while any open PR's checks run, in five while any PR could still change or GitHub could not be asked, and not at all once every one is merged; and when a window comes back into focus once its last good run is a minute old (`links.focus`).
With `ask` off in its options, a switch in Settings › Plugins, it runs no `gh`: it prints each PR by the title GitHub last gave (`seen.json`), with the names it is found by, so `claude-ui/pull-requests/pr:7` still finds it, and says that asking is off as its problem.

**What GitHub says gives the pull-requests plugin's types their facts**, and some of it is read so that a type marks only what is news.
A conflict GitHub has not worked out yet, as after a push, counts as what was last seen of it (`withKnownConflict`, `status.ts`), so a conflict that stays does not mark again each time it comes back.
A second request for changes while one already stands, another reviewer's or a new round of the same one's, marks again ([decided 2026-11-06](../../../../docs/decisions/0178-a-second-request-for-changes-marks-again.md)): GitHub's review decision stays changes requested throughout, so `claude-ui/pull-requests/pr.state:changes-requested` gives the ids of each reviewer's latest review asking for changes as its tokens, a new id being a new request.
**A reason GitHub takes back is settled with the run that says so** ([decided 2026-11-14](../../../../docs/decisions/0222-a-pr-reason-github-takes-back-is-settled.md)), into the session's history as `resolved`: failing checks once GitHub no longer reports them failed, as when they run again or pass, a conflict once GitHub says there is none, a conflict it is still working out keeping it as what was seen before, changes requested once the review no longer asks for them, and all three once the PR is merged or closed; the PR's other reasons stay, and a run in which a request to GitHub failed, or a PR it has no status for, settles nothing.
New commits since your review is the PR's head no longer being the commit your latest submitted review was on, kept as true or false rather than as commit ids, so it marks once per review: a second push before you review again finds it true already ([decided 2026-11-06](../../../../docs/decisions/0186-new-commits-since-your-review-marks-once-per-review.md)); a rebase moves the head too, and no type of its own tells one apart.
A field GitHub left out, commits since your review, your review asked, or the count of approvals where the repository needs a number, cannot be told (`untold`, `known.ts`), so what a type reading that state saw of the PR is forgotten and the field coming to be known marks nothing.
The role is the one GitHub gives with the change, and a status without one fires no type that lists roles, so nothing is marked on a guess; a type that lists no roles fires for every role; a type's `roles` say whom it marks, not whether its query matched, so a role in them coming to be known marks nothing either.
GitHub keeps the review decision at changes requested while any reviewer's latest review requests changes (seen on the PRs linked 2026-10-29: one stayed so beside another's approval, and nineteen turned approved only once their requester approved or was dismissed), so approved marks once no request is left, without the app working that out.
While GitHub cannot be asked, or asking is off, nothing of a PR is looked at and what the types saw of it is kept, so a change made meanwhile marks once the plugin can tell again ([decided 2026-12-08](../../../../docs/decisions/0328-prs-are-plugins-the-app-ships.md)).
A change to `approvals` runs the plugin again, so a PR its new number makes approved marks as a change GitHub made would.

Approved is GitHub's review decision and, where the github plugin's `approvals` names the PR's repository, that many approvals counted from the reviews: the number only raises GitHub's bar ([decided 2026-11-06](../../../../docs/decisions/0187-the-approvals-setting-only-raises-githubs-bar.md)); a team that merges on two where GitHub asks one sets two, and below it the PR reads as review required, the accent, its count in a session's options.
The repository's own number is not asked of GitHub.
An open PR with no review decision stays the accent even with its checks passed, since GitHub's schema describes the decision only as "the current status of this pull request with respect to code review", and says nothing of what a missing one means.
