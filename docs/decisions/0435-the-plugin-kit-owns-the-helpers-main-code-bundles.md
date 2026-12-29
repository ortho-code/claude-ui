# The plugin kit owns the helpers main code bundles

- **Date:** 2026-12-29
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0434](0434-the-plugin-kit-owns-the-types-of-what-window-code-is-handed.md): what main code is handed, and the helpers it bundles, no longer come from the app's own files.

## Decision

The helpers a plugin's main code bundles, and the types of what it is handed, are the plugin kit's own source, in `packages/plugin-kit/src/main/` and `main-code.ts`, and import nothing of the app.
Those a plugin can count on are given by `@claude-ui/plugin-kit/main`; the others, the reads of a file's diff, of bases and of a transcript, by `…/main/experimental`, and may change in any version.
The app runs many of the same helpers, which its main process imports from `src/main/kit.ts`, but for its log, which that file imports and which takes two that need no tie.
What a helper needs of the process it runs in, where its lines go, the environment git runs with and the bases kept for a project, it is tied to: the app ties them in that file, and the bases where it serves them; `tieToHost` ties a plugin's lines and bases to its host, and its git runs with the environment its worker was given.
What only the app needs of them comes through `…/internal`, which a lint rule keeps from every shipped plugin and which is to be left out of the published package.

## Why

A kit that somebody without this repository can use must hold what it gives.
The app reads a checkout's changes and a transcript by the same code as the plugins, so one of the two had to own it, and the kit cannot reach into the app.
The reads of a diff and of a transcript follow what git and Claude Code write and what the shipped plugins ask, and a promise on them would hold both back.

## Turned down

- A copy of the helpers in the kit: the app and the plugins would drift apart on what a changed file or a request is.
- Tying the helpers as main starts: a module that runs one earlier, or a test, would run it untied and lose its lines without a word.
