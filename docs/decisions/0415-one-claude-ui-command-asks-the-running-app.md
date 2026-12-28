# One `claude-ui` command asks the running app

- **Date:** 2026-12-28
- **Area:** [Processes](../architecture/processes.md#processes)

## Decision

There is one command, `claude-ui`, with what it does in groups under it, `claude-ui plugin reload acme/tracker`; the first group is `plugin`, with `list`, `status`, `reload`, `on` and `off`, and another command comes only once something needs it.
It does nothing itself: it asks the running app, which does what its own button or setting does, and prints the answer.
`reload` never switches on a plugin that is off, and names the command that does.
It works by name in the sessions the app starts, and the documentation names it; no session is told of it in its prompt.
Each copy of the app writes its own command into its own data folder as it starts, and the command asks through files there.
Its words and help are read by the library Commander.

## Why

Whoever writes a plugin with an AI should not have to press Load again after each change, and the AI can only do it, and hear what went wrong, through something it can run.
Groups with a space are how `git`, `docker` and `claude` itself do it, and one name to know leaves the rest to its help.
Files in the data folder need no port and no socket, whose path has a length limit that a preview's folder can go past, and reach only the copy of the app that owns the folder.

## Turned down

- A command per subject, such as `claude-ui-plugin`: every next subject would be another name to find.
- Names with a colon, `claude-ui plugin:reload`: Commander can list such commands under a heading, but a help page for one group would be the app's own to write.
- A line about the command in every session's prompt: every session would carry it, and few write a plugin.
- `reload` switching a plugin on: one switched off on purpose would come back from a request that only meant to load it.
- Reading the arguments without a library: help and errors for each command would be code of the app's own.
