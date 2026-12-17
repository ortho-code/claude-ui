# The Editor is a plugin the app ships, with main code of its own

- **Date:** 2026-12-10
- **Area:** [Panels](../architecture/panels.md#the-editor)
- **Partly replaced** by [0368](0368-a-checkouts-changes-are-an-app-service-the-plugins-share.md) on 2026-12-17: its main code no longer answers the reads of a checkout's changes and of its working tree, which the app reads for every plugin.

## Decision

The Editor is `claude-ui/editor`, a plugin the app ships in `bundled/plugins/claude-ui/editor/`, with window code and main code of its own, reaching the app only through what any plugin is handed and the plugin kit.
Its main code answers its window code's reads with the app's own reads of git and of a session's transcript, which the kit gives, measuring from the bases the app keeps for each project, which it asks through its host.
How it draws a diff is kept in its own data folder, copied there once from `meta.json`; the bases stay the app's, since the Explorer's base picker sets them and the Editor only reads them.
Its checks are its own, in its folder: its window checks open files through the openers as any list would, with no Explorer in the window.

## Why

A plugin the app ships is held to the same contract as one of yours, so the contract is proven on real work, and the Editor can be switched off or replaced ([0356](0356-plugins-stand-apart-where-they-can.md)).
A call into a plugin's main code may take ten seconds before its worker is ended ([0352](0352-a-plugins-main-code-runs-in-one-host-a-worker-each.md)); reading the diff of a file of 300,000 lines with half of them changed took about 1.5 seconds on a busy machine, its diff 66 MB as JSON, so the limit stands; how long the port takes to carry a diff that large was not measured.

## Turned down

- The Editor keeping the bases in its own data folder: the Explorer needs them as much, so it would have had to ask the Editor for them.
- The Editor's main code carrying copies of the app's reads: two copies of one read drift apart; the kit gives the app's own.
- The Editor's checks staying with the app's and pressing the Explorer's rows: they would tie the two plugins together.
