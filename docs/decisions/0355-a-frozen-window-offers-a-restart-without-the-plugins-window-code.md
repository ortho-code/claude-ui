# A frozen window offers a restart without the plugins' window code

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)

## Decision

When the window has stopped responding for ten seconds by Electron's count while plugins with window code are in force, main offers a restart that leaves their window code out for the next start, naming them all.
On that start the window is told of no plugin with window code, and the line under it names the plugins left out; the start after it loads them again.
Your sessions stop as any quit stops them and come back as after any restart.

## Why

Which plugin hung the window cannot be told reliably, so the offer names every plugin that has window code rather than guess.
A reload of the window alone cannot be offered: a reloaded window cannot take back the terminals main still runs, which would run on unseen until the app quits.
Ten seconds lets a passing hitch go by without asking.

## Turned down

- Reloading the window with the plugins' window code left out: the sessions it ran would run on, out of sight.
- Naming the one plugin that hung the window: nothing tells it reliably.
- Doing nothing beyond the log line: a window that never comes back leaves only a kill, after which the plugin hangs it again on the next start.
