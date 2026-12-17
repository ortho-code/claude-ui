# A checkout's changes are an app service the plugins share

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0358](0358-the-editor-is-a-plugin-the-app-ships-with-main-code-of-its-own.md) and [0361](0361-the-explorer-is-a-plugin-the-app-ships.md): neither plugin's main code answers the reads of a checkout's changes and of its working tree any more; the app does.
- **Replaces in part** [0366](0366-the-plugin-kit-gives-window-code-its-types-apart-from-the-helpers-it-bundles.md): the helpers the kit gives window code no longer hold the watch of a working tree and the reads of a checkout's changes.

## Decision

A checkout's changes, the files git lists for a question and the watch of its working tree, are read in main for every window and plugin, once per checkout and question whoever asked, and a plugin's window code reaches them as `app.checkouts`, an addition to the window API that makes it 1.2: `follow` hears every read of a checkout's changes for a question, `read` reads them now, joining a read under way, and `followedQuestion` names the question the first follower in the window follows.
Main runs one `CheckoutReads`, the same code each plugin bundled for itself before, so a follower is told by the same rule: each read of its question, unless the last it was told said the same about the same working tree.
A window follows under an id it gives each follower, and its followers go as it goes or once it has loaded its page again.
Keeping a base, which a plugin asks of the app through its host, reads every followed checkout again.
`host.bases` stays as version 1 has it; the plugins' main code gets no reads of the changes until one needs them.
The shipped plugins follow through it rather than through reads of their own, and the plugin kit no longer gives the reads, the working tree's watch, or the main-side reads behind them; git for a plugin's own main code beyond the changes stays a later question.

## Why

Measured on 2026-12-17 with both shipped plugins showing one checkout, each reading it in its own worker: the doubled git cost nothing that mattered, about 100 ms more every 30 seconds on a repository of 23,000 files, but a read one plugin asked reached only that plugin.
An Editor tab showed a turn's changes up to a minute after the Explorer did, on its own poll, and a base kept in the Explorer reached it only once its working tree changed or a file was opened by its path.
One set of reads in the app makes a read anyone asks reach everyone following, which is what the app and the kit holding what more than one plugin needs means here ([0356](0356-plugins-stand-apart-where-they-can.md)): neither plugin requires the other, and either reads the changes whether or not the other is there.
Main, rather than the window, also serves a plugin's windows of its own, which would otherwise keep reads of their own.
The reads leave the plugins' workers, so the ping that ends a busy worker ([0363](0363-a-plugins-main-code-is-ended-only-when-its-thread-stops-answering.md)) no longer covers them; git's own ten-second limit does, and a read that fails comes as git's own words, as before.

## Turned down

- One set of reads in the window: each plugin window of its own would keep its own, and the reads would come back into the bridge anyway.
- The plugins' host: the app's code would stop whenever the plugins' host stops.
- A process of the app's own for the reads: about 79 MB for nothing, since git already runs in processes of its own.
- Leaving each plugin its own reads: what one plugin reads would keep missing the other.
