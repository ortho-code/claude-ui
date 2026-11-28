# The app's use is recorded in a usage log

- **Date:** 2026-11-08
- **Area:** [The usage record](../architecture/logs.md#the-usage-record)
- **Partly replaced** by [0283](0283-review-is-a-view-and-a-section-heading-has-a-menu.md) on 2026-11-29: how often the review was used is no longer recorded, since Review is a view.

## Decision

`usage.log` counts the app's use over weeks: how many sessions were decided, how often the review was used, and how noisy needs-you is.

## Why

The session model's next stages are checked against real use before they are built.
