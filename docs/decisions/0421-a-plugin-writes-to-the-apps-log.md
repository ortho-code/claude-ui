# A plugin writes to the app's log

- **Date:** 2026-12-28
- **Area:** [The log](../architecture/logs.md#the-log)

## Decision

A plugin's window code, its main code and its links script can each write to the app's log, each line named with the plugin.
Window code has `app.log(level, message)`, as main code has `host.log`, and what a links script writes on stderr is logged once its run ended, each line that is not blank a line of its own, cut at the length a line of the window's is.
A script's lines are `info`, and `warn` where the run failed or the app refused what it printed; of more than 50 the last 50 are kept, under a line saying how many came before them.
A panel's script stays as it is: a `command` panel shows what it writes, and a `list` panel quotes its last lines on stderr when a run fails.
The log's own promise, that it holds none of your prompts or conversations, is the app's; a plugin's lines are its own, and the plugin docs tell an author to log nothing of what the script was handed.

## Why

A links script's stderr was thrown away, so a script that threw said only its exit code, and neither a script nor window code had a way to say something worth knowing that is no problem to show.
The github plugin showed that it could not look for a PR in place of what GitHub said of every other PR, which it had been told.
Stderr is what a script writes to already, an uncaught error included, and the last lines are where such an error says itself.

## Turned down

- A level in the text, such as `warn: …`: a script's own output could begin that way, and code that wants levels has `log`.
- The first 50 lines: a run that fails after much output would lose the reason.
- Logging each line as it comes: whether the run went well, what it printed included, is what makes its lines a warning.
