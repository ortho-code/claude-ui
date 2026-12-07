# A plugin is named by its vendor and its own name

- **Date:** 2026-12-07
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

A plugin lives in `plugins/<vendor>/<name>/` and is named `<vendor>/<name>` everywhere a plugin is named: `requires`, `plugins` in `settings.json`, its stored links, its data folder and the log.
The vendor is whoever makes the plugin, a person or an organisation, such as `acme/tracker`.
The plugins the app ships are of the vendor `claude-ui` and live in the repository in `bundled/plugins/claude-ui/<name>/`, beside what else the app ships written as a person's own files would be; a person's own `plugins/claude-ui/` folder is not read, and neither is a plugin folder straight in `plugins/`, and the log says so for each.
A kind of link keeps its id as it is, without a vendor.

## Why

Two makers can each write a plugin about the same thing, such as two plugins for pull requests, and neither should have to know the other's name to avoid it.
Reserving the app's vendor means a plugin the app adds later can never meet one of a person's own, so the old rule that a person's plugin named like the app's is not read has nothing left to catch.
Keeping the app's plugins in `bundled/` rather than `src/` puts them where a person's own sit in the config folder, apart from the app's code, so the line between the app and its plugins shows in the tree.

## Turned down

- A name of one part, as before: two plugins of the same name from two makers could not both be dropped in.
- The vendor in `plugin.json` rather than a folder: the name a folder gives cannot disagree with itself, and two plugins of the same name could still not sit side by side in one folder.
- Reading a plugin folder straight in `plugins/` for a while yet, under its bare name: two rules for one name at once, for a change a person makes once by moving a folder.
- The app's plugins in `src/plugins/`, as before: nothing in the tree would show that they reach no more of the app than a person's own can.
