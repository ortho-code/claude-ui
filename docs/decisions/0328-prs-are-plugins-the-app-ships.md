# PRs are plugins the app ships

- **Date:** 2026-12-08
- **Area:** [Reading sessions](../architecture/sessions.md#reading-sessions)

## Decision

What the app knew of GitHub is two plugins it ships, and nothing of it is left in the app's own code.
`claude-ui/pull-requests` declares the kind `pr`, its roles, its fields, its standing and the nine PR needs-you types, and prints no links; `claude-ui/github` requires it and adds the PRs on GitHub: it reads them from the transcripts, finds the ones a session created or posted on, asks GitHub what it says of each, and prints each session's PRs and what is known of each.
A PR's key is its host and reference in lower case, `github.com/acme/app#7`, its label `#7 · title`, and its repository the first line under it.
`prStatus` and `approvals` become the github plugin's options `ask` and `approvals`, a list of `{ repository, count }`, moved into `plugins["claude-ui/github"]` in the settings once.
What GitHub last said of each PR, and what was found, is kept in the plugin's data folder, so a merged PR is not asked again after a launch either.
A PR's changes mark by the one marking every plugin's kind has: a change marks when a run of the plugin tells it, and a change to `approvals` runs the plugin again, whose new facts can mark.
While GitHub cannot be asked, or asking is off, nothing of a PR is looked at and what the types saw of it is kept, so a change made meanwhile marks once the plugin can tell again.
With asking off the plugin still prints each PR with the names it is found by, and says that asking is off as its problem.
What the types saw (`needsYouSeen`) is not moved to the new keys: a PR is seen for the first time again under its new key, which marks nothing.
A stored reason's PR is read under its new key, the held PRs in `meta.json` (`prLinks`) are read as held links of kind `pr`, and the sessions file gives `links` alone, a reason naming its `link` in place of `pr`.

## Why

A forge is an extension, not the core: with GitHub inside, a second forge would have been a second copy of the reading, asking and marking, and the marking was code of its own that no other kind shared.
One kind for every forge keeps a query, a view and a needs-you type working for all of them, so `pr.state:merged` asks the same of a PR on Bitbucket.
A plugin's run is a process of its own, which keeps nothing in memory between runs, so what it saw goes in its data folder.
The window cannot tell a change GitHub made from one a new option made, since both reach it as a run's facts; telling them apart would need the app to know what each option of each plugin changes.
Asking switched off and GitHub not answering reach the window the same way, as the plugin's problem, and are read the same way.
Moving `needsYouSeen` to the new keys would bring back a change made while the app was closed across this upgrade, and nothing else; a first sighting under the new key costs no mark.

## Turned down

- The github plugin declaring the kind itself: a second forge would declare a second kind, and every query, view and type would need one per forge.
- `prStatus` and `approvals` staying the app's settings: the app would keep settings of a forge it no longer knows.
- A quiet second look at the last run with the options as they are now, as before: only the app can take it, and it would have to know which facts an option changes.
- Emptying what the types saw while asking is off: it would also empty it whenever GitHub does not answer, and lose the changes made meanwhile.
