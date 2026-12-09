# Ready to merge is the pull-requests plugin's

- **Date:** 2026-12-09
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)

## Decision

The needs-you category `ready-to-merge` ships in the pull-requests plugin, listed in its `needsYou`, at the place it had among the app's (`order` 30); the app keeps Your turn, Back to work, Look again, Reminders and Finish up, and its own four types.
With the plugin switched off, the category goes with its types, and a look or a place in the strength order given it waits, unused, until the plugin is back ([0342](0342-a-look-or-place-naming-nothing-in-force-costs-only-itself.md)).

## Why

Merging is what a pull request waits for, so the heading belongs to the tool it names (`docs/principles.md` § The core is sessions); the other four headings say what a reason asks of you, whatever tool it comes from.
The app's own types cannot move into a plugin: claude asking or being ready and the two reminders are marked by the app itself, not by a query on a plugin's link.

## Turned down

- Keeping it the app's: a heading named for one tool in the core, empty for anyone without pull requests.
- Moving the four general categories too: each other plugin would have to require the pull-requests plugin for a heading such as Back to work.
