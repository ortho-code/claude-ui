# A plugin's main code is ended only when its thread stops answering

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0352](0352-a-plugins-main-code-runs-in-one-host-a-worker-each.md): a call left unanswered no longer ends the worker by itself, a worker that answers no ping for about five seconds while a call waits does; and main code that stopped starts again at once where the window listens to it, not only on its next use.

## Decision

While a call into a plugin's main code waits, the host pings its worker every second, and the worker's thread answers each ping once it is free between two steps of its work; a worker that answers none of five pings in a row, five to six seconds, is ended, and a call that only waits, as on git, keeps its worker however long it takes.
Its main code stopping, ended so or crashed, is said under the window as its main code's stop, not counted as a throw of the plugin's: a second stop within a minute leaves its main code stopped until the app starts again or the plugin is loaded again, every call failing at once, while its window code goes on.
After a first stop the window asks for its main code again at once where the plugin listens to it, and once the main code there says it is ready, its `activate` done, tells the plugin through `app.main.onRestart`, so it can ask again for what its main code held, such as a watch; a port main refuses says no such thing, so it tells nothing; the Explorer lists and watches its folders again on it.

## Why

A limit on each call could not tell a busy loop from a slow read: git has a ten-second limit of its own, so one slow read in a large repository ended the worker and the folder watches it held, and as a throw, a second within a minute switched the whole plugin off.
A ping is answered whenever the thread is free between two steps of its work, so only work that holds the thread for about five seconds on end is ended, as a loop that never yields does; reading the diff of a 300,000-line file with half its lines changed took about a second and a half on a busy machine, the port's carrying of it not measured ([0358](0358-the-editor-is-a-plugin-the-app-ships-with-main-code-of-its-own.md)).
A stop of the main code is not a fault of the window code, so switching the whole plugin off for it took away what still worked, such as the Explorer's panel.

## Turned down

- A longer limit on each call, such as a minute: a slow read still ends the worker and its watches, only later.
- Starting the main code again only on the next call, as before: a plugin that only listens, as for folder changes, would hear nothing until it happened to call.
