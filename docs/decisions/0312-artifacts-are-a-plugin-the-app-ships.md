# Artifacts are a plugin the app ships

- **Date:** 2026-12-03
- **Area:** [Links](../architecture/sessions.md#links)
- **Partly replaced** by [0325](0325-a-plugin-is-named-by-its-vendor-and-its-own-name.md) on 2026-12-07: its code sits in `bundled/plugins/claude-ui/artifacts/` and is built into `dist/plugins/claude-ui/artifacts/`.

## Decision

A session's artifacts are links the artifacts plugin prints, a plugin the app ships, and no longer a field of the session that main's transcript reader fills.
Its code sits in `src/plugins/artifacts/`, type-checked by a project of its own and bundled with the plugin contract into one script beside its manifest in `dist/plugins/artifacts/`; the layers let it import only the plugins' folder and the contract.
Main reads that folder as it starts, registers the plugin's kind after its own, and runs its script on the app's own Node, which reads it inside the packaged app's archive too, so the package is left as it was.
The Editor's frame for an artifact is given for a page a link the session's plugins last printed opens in the Editor, from the file that link names, instead of a publish found in the session's transcript.
Whether that file is still on disk is asked by main on every listing, for every link that opens a page in the Editor, and a link whose file is gone reads quieter, whichever plugin printed it.
Artifacts are drawn as before; only on the first launch with the plugin do their marks come a moment after the list, once its first run is in, since from then on the app keeps the links it printed and shows them as it starts.

## Why

A plugin the app ships proves the contract on a kind people already use, and one held to the contract alone can do nothing a person's own plugin could not.
A frame given only for a page a stored link names keeps the rule that only a page the session published is served, and no longer reads the session's whole transcript afresh for every frame asked for.
A file is cleared from a scratchpad without the transcript changing, so the plugin would only learn of it on its next run; asked on every listing, a gone file reads quieter as soon as it did before.

## Turned down

- The plugin as plain JavaScript beside the bundled views, with no build step: untyped against the contract, and untested by the type check.
- Its script compiled file by file rather than bundled: it would then require the contract from the app's own build, so it would run only inside it.
- The plugin saying for itself that a file is gone: one rule fewer in the app, but a cleared scratchpad would show only after the plugin's next run.
- Unpacking the plugins from the packaged app's archive: a run on the app's own Node reads a script inside it, as a packaged build showed.
