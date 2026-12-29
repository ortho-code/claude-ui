# A plugin is in use or not working, to people

- **Date:** 2026-12-29
- **Area:** [UI conventions](../architecture/ui-conventions.md#ui-conventions)

## Decision

What people read says that a plugin, or what it adds, is in use or not in use, and that it is not working where a mistake or a plugin it requires keeps it out.
That holds for the window, the `claude-ui` command, the log, the guide and the plugin contract, and `test/text/in-use.test.ts` checks it.
The code's names, its comments and the architecture notes keep "in force".

## Why

"In force" is a phrase for laws: nobody says it of a program, and "not in force" does not tell someone that their plugin does nothing.

## Turned down

- Renaming it in the code too: a large change that nobody using the app sees.
- "On" and "off" alone: a plugin switched on can still not work.
