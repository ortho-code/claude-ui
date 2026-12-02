# A slowed live update is measured, not held

- **Date:** 2026-12-02
- **Area:** [The performance checks](../architecture/build-and-checks.md#the-performance-checks)

## Decision

A status change and twenty at once are held to their budget, no task longer than a frame, only at the machine's own speed.
With the CPU slowed four times over they are measured and reported, as a listing change and the minute's clock are, and the check does not fail on them.

## Why

Slowed, a status change took about 180 ms at the 95th percentile when the budget was set, and since the list's redraw was reworked on 2026-11-18 and 19 it has mostly taken about 20 to 50 ms, with single runs higher.
What is left over the frame is mostly the frame's own drawing rather than the app's script, with nothing measured left to take that would close the gap; that was accepted on 2026-11-19.
A check that fails on every run teaches its reader to pass over its failures, a real one among them.
Measured on 2026-12-02 in three paired runs, at a one-minute load under 3 on 24 cores, the slowed status change's 95th percentile was 2 to 6 times lower than at the commit that set the budget, so the failure was never a slowdown.
The slowed numbers stay in the report, so a run still shows how far over the frame they are.

## Turned down

- Holding the slowed run to a looser limit, such as 60 ms: the number would come from the run-to-run noise rather than from what the window needs.
- Holding it to 16 ms until the drawing meets it: nothing planned would.
