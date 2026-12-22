# What is said of a session's run stays the app's

- **Date:** 2026-12-22
- **Area:** [Tab lifecycle](../architecture/claude.md#tab-lifecycle-a-tab-can-exist-without-a-process)
- **Replaces in part** [0397](0397-needs-you-and-the-dot-stay-the-apps-own.md): `app.was-running`, the list of sessions that were running when the app closed, and the attention toasts stay the app's, rather than going with the tabs when they become a plugin.

## Decision

A session held in the terminal area, its claude running, starting, stopping or none, is the app's own: a session run (`SessionRun`), under the token of its terminal, which `/clear` and `/resume` keep while the session in it changes.
What is said of runs stays with them, the app's whatever shows them: which sessions were running when the app closed, the reason `app.was-running` a launch marks them with, starting them again at launch as `runningSessionsAtLaunch` says, the crons a stopped claude had scheduled, and the toasts of a run out of sight that turns waiting or ready or has not left a stop.
The tabs, to become a plugin, keep what is said of tabs alone: which runs the bar lists and in what order, the tab each project returns to, putting the open tabs back at a launch, the bar and its fold, its button and Close tab.

## Why

A run out of sight is still cut off by a close, still turns ready or waiting unseen, and still hangs on a stop whether or not a tab bar shows it, so a user who switches the tabs off needs the mark and the toasts all the more.
Every field the app kept on a tab but its place in the bar was about the session's claude or its terminal, a cold one's included, so the record is the run's renamed, and the tab is an order over runs; only a leave's `close`, which removes the tab once claude has gone, still names the tab, and goes with Close tab.

## Turned down

- The running list, `app.was-running` and the toasts going with the tabs, as 0397 said, which called them the tabs' state: they are about the runs a tab shows, and a user without tabs would lose them.
- Splitting a tab's record into a run and a tab now: a tab with no run cannot exist, and the order moves out with the tabs.
- `Run` and `runs` as the names: `RunEnd`, the module `panels/runs.ts` and a list panel's `runs` already name a panel's command runs, and main has a `Run` of its own.
