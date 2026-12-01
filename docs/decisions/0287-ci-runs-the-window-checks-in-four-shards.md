# CI runs the window's checks in four shards

- **Date:** 2026-12-01
- **Area:** [The window's checks](../architecture/build-and-checks.md#the-windows-checks)

## Decision

CI runs the window's checks as four shards on four runners side by side, each with a worker per CPU, beside one job for the linter, fallow, the build and the unit tests.
Elsewhere the checks keep Playwright's default of half the CPUs.

## Why

On one runner of 4 CPUs, Playwright's default gave 2 workers, and the window's checks took 12 of a run's 15 minutes, which ran into the job's time limit.
A public repository's standard runners cost nothing, so four of them side by side cost only the setup each one repeats.
A runner does nothing else while the checks run, so all its CPUs can go to them, where a person's machine keeps room for what else it runs.

## Turned down

- Fewer checks: one costs about 0.6 seconds, so cutting a tenth of them would save about a minute and lose what they hold.
- Caching the browser: installing it takes about 14 seconds, and Playwright advises that restoring a cache takes as long.
