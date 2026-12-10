# Plugins stand apart where they can

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)

## Decision

A plugin is best when it needs the app alone, and two plugins that work together meet through what the app offers every plugin, so either can be switched off or replaced and the other goes on.
An API of a plugin's own that another requires, through `requires` and `app.required`, is kept for two that belong together where nothing the app offers fits, an exception chosen rather than the way plugins meet by default.
The app and the plugin kit hold what more than one plugin needs or any plugin could use; what only one plugin needs stays in it.
The Explorer and the Editor follow it: neither requires the other, a press on a file in the Explorer goes through the openers, and the reads both need are code the kit gives both.

## Why

A user can then replace the Editor with an editor of their own and keep the Explorer, or the other way round, and switching one off leaves the other working.
It is a preference rather than a rule, since some plugins do belong together, and building something into the app or the kit for one plugin alone would grow both with what only that plugin needs.

## Turned down

- The Explorer requiring the Editor and calling its API, the reads both need being the Editor's: the Explorer could not be used with another editor, nor without the Editor.
- A rule that no plugin may require another's code: some plugins belong together, and a general way would be built for them alone.
