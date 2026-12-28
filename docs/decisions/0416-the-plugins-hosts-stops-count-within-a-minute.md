# The plugins' host's stops count within a minute

- **Date:** 2026-12-28
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0352](0352-a-plugins-main-code-runs-in-one-host-a-worker-each.md): a second stop of the host leaves every plugin's main code stopped only when it comes within a minute of the one before.

## Decision

The host the plugins' main code runs in starts again on the next ask after it stopped, however often it did, unless it stopped twice within a minute; then no plugin's main code runs until a plugin is loaded again, one in force comes, goes or changes, or the app starts again.
A minute is what a plugin's throws and its own main code's stops count within too, by one rule.

A plugin asking for its main code while the host is stopped for good is told that it does not run, which counts as no stop of the plugin's own; where it listens to its main code, it is asked for again once the host may start again.

## Why

The app can stay open for days, and two crashes days apart ended every plugin's main code, though the host ran well in between.
A host that cannot run stops again soon after it starts, which a minute still catches.

## Turned down

- Counting over the whole run: it says more about how long the app has been open than about the host.
- Never leaving it stopped: a plugin that crashes the host as it starts would have it start and crash without end.

A host that crashes every few minutes keeps being started again, each stop said in the log, and under each window that was using a plugin's main code; that is accepted.
