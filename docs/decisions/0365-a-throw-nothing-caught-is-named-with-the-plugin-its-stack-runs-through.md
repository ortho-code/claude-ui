# A throw nothing caught is named with the plugin its stack runs through

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0414](0414-a-plugin-gets-new-code-on-a-fresh-start-alone.md) on 2026-12-28: such throws switch a plugin off until it is loaded again or the app starts again.

## Decision

A throw in the window that no call of the app's caught, and a promise rejected with nothing to catch it, are named, where the `Error` thrown records a plugin's module in its stack, with the plugin of the innermost such frame, found by the address that module was loaded from, and said and counted as any throw of the plugin's: under the window and in the log, and a second such throw from the same plugin within a minute, wherever in its code, switches it off until the app starts again.
That reaches a callback a plugin handed one of the app's components in `look`, such as a menu item's, and a listener or timer of its own; an `Error` whose stack shows no plugin's module, and a thrown value that is no `Error`, are the app's, and left as they were.

## Why

The app calls a plugin's code through its API guarded, but a menu item's action runs from the app's menu on a press, long after the call that handed it over, so a throw there reached the window's console with nothing to say whose it was.
Every frame of a plugin's code carries the address its module was loaded from, so an `Error` built while its code runs, within the frames a stack records, names the plugin whichever way that code was reached; one the app's code built alone, such as an answer from the plugin's main code that failed or ended, which the plugin never caught, names none.

## Turned down

- Wrapping every callback `look` is handed: each component would wrap its own callbacks, nested ones too, such as a submenu's items, and a listener or timer the plugin sets itself would still go unnamed.
