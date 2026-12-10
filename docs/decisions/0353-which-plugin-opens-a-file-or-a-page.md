# Which plugin opens a file or a page

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)

## Decision

A plugin says in its manifest what it opens, in `opens`: files, by patterns of their names, and a link's page, so the app knows the openers before any plugin's code loads.
Where more than one opens a thing, `openers` in `settings.json` names the one a press uses by the kind of thing, as `{ "file": "acme/phpstorm" }`; without it, the app's own opener of that kind, one the app registers itself or else a plugin it ships that opens it; without one, the first plugin that opens it, by name.
A web address is the app's own to open, in the browser, and a file and a link's page the Editor's, a plugin the app ships, while it is not switched off.
A plugin chosen that does not load, or opens nothing of the kind, gives way to the next of these.

## Why

One opener is the common case, and a press should open at once rather than ask; where there are two, which one opens has to be something you chose, not what happened to load first.
A plugin the app ships counts as the app's own, so a plugin of yours that opens every file takes them from the Editor only once `openers` names it, rather than because its name sorts first.

## Turned down

- Asking on every press which plugin opens it: a menu on every press, for the case of one opener too.
- The plugin loaded first opening it: which one opens would depend on the order things happened to load, and nothing would say so.
