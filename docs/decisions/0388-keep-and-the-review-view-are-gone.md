# Keep and the Review view are gone

- **Date:** 2026-12-22
- **Area:** [The review](../architecture/session-list.md#the-review)
- **Replaces** [0165](0165-the-reviews-shared-conditions-hold-for-every-act.md), [0218](0218-a-review-row-reads-like-any-other-row.md) and [0255](0255-the-review-counts-whole-days-from-midnight.md): there is no review for them to shape.
- **Replaces in part** [0283](0283-review-is-a-view-and-a-section-heading-has-a-menu.md): Review is no longer a view the app ships; a section's heading keeps its menu.
- **Replaces in part** [0200](0200-the-apps-use-is-recorded-in-a-usage-log.md): the usage record no longer notes a keep.

## Decision

The views plugin no longer ships Review, and the bar of selecting several has no Keep: `kept:` is gone from the query, and the app neither reads nor writes `meta.json`'s `kept`, which stays in the file as it was for an older build.
`is:ready-to-finish` stays the app's word, so a review of your own is one view file, which `UPGRADING.md` gives.

## Why

Neither was used, and Keep existed only to take a session out of Review for a while.
Without Keep, every act of the bar of selecting several is also an item of a session's menu.

## Turned down

- Keep and Review as a plugin of their own the app ships: a plugin carried for nobody.
- Review kept without Keep: a view nobody picks, which anyone can write as their own.
- `is:ready-to-finish` removed with Review, and a kind's `settles` with it: a review of your own could not be written then, and a plugin declaring `settles` would become a problem.
