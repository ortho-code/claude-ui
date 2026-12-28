# A plugin's main code runs in one host, a worker each

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0363](0363-a-plugins-main-code-is-ended-only-when-its-thread-stops-answering.md) on 2026-12-17: a worker is ended only when it answers no ping for about five seconds while a call waits, not for a call left unanswered for ten, and main code that stopped starts again at once where the window listens to it, not only on its next use.
- **Partly replaced** by [0414](0414-a-plugin-gets-new-code-on-a-fresh-start-alone.md) on 2026-12-28: a host that stopped twice starts again once a plugin is loaded again, not only once the app starts again.
- **Partly replaced** by [0416](0416-the-plugins-hosts-stops-count-within-a-minute.md) on 2026-12-28: a second stop of the host counts only within a minute of the one before.

## Decision

The plugins' main code runs in one host, an Electron utility process started when the first plugin with `main` is needed, each plugin's module in a worker thread of its own.
A plugin's window code and the host talk over a port the app hands both, which the host relays to the plugin's worker, so main relays nothing after the handover.
A call the worker leaves unanswered for ten seconds ends that worker, and the next use starts it afresh; a host that stops is started again on the next ask, and a second stop leaves every plugin's main code stopped until the app starts again.

## Why

An idle process on the app's Node measured 79 MB on a probe the day before, counting pages shared with other processes once, and one with a worker thread about 10 MB more, so a worker each costs a tenth of a process each.
A busy loop in one plugin is stopped by ending its worker once a call to it goes unanswered, and a throw is caught per plugin, so only a crash of the host itself, such as in a native module, reaches the others.
A utility process takes the window's port from main, which a process started on the app's Node does not; a worker thread cannot be handed an Electron port, so the host relays it.

## Turned down

- A process per plugin: 79 MB each, for the one gain of a native crash staying in one plugin.
- One host loading every plugin's module on its own thread: a busy loop in one stops every plugin's main code, and none can be stopped alone.
- The app's main process: a throw or a busy loop there stops every session's terminal and every window.
- A run of a script per call, as a plugin's scripts are run: a watch kept between calls, as on a checkout's files, cannot be one-shot.
