# The window checks run a plugin's main code on Node

- **Date:** 2026-12-29
- **Area:** [The window's checks](../architecture/build-and-checks.md#the-windows-checks)

## Decision

In the window checks a plugin's main code runs in a worker of the process that runs the checks, by the app's own relay and worker, with a data folder and variables the check may give (`mains`), and its messages are carried to the page and back.
It is the module the manifest names, as the window code is.
A check fails when its plugin's main code stops or logs an error while the check runs.
The Editor, the Explorer and the history keep answers of the stand-in's own in place of their main code.
What a panel's script prints is the check's to give, for any plugin's list or command panel (`printed`), and the kit has a stand-in plugin with a list panel whose rows name sessions.

## Why

The page has nothing of Node's, so main code that imports `node:fs` could not be loaded there at all, and its host lacked the log and the kept bases.
The window writes a main code's stop to the log as a warning and goes on, so a check that did not look for it would pass.
A plugin's mark or menu item on a panel's row could be checked only by the app, since no plugin's check could boot a list panel.

## Turned down

- The shipped plugins' own main code: their checks arrange git's answers and transcripts as tables, and would each need a repository and transcripts on disk.
- Bundling a `main.ts` beside the module the manifest names, as a links script is run: the checks would pass on code that is not what ships.
- Running a panel's script: its list is what the check is about, and `printed` says it in the check itself.
