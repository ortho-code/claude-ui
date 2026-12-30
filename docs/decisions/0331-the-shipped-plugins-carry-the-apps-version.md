# The shipped plugins carry the app's version

- **Date:** 2026-12-09
- **Area:** [Build](../architecture/build-and-checks.md#build)
- **Partly replaced** by [0442](0442-every-release-publishes-the-plugin-kit.md) on 2026-12-30: the plugin kit's version is still its own, and is raised at every release of the app too, its patch where nothing of the kit changed.

## Decision

Each plugin the app ships carries the app's version in its `package.json`, raised with the app's at every release, whether or not the plugin changed.
Each keeps its own `CHANGELOG.md`, in the app's changelog's form; a release dates each plugin's `## Unreleased` that holds entries as that version's section, a plugin without changes gets no section for it, and the app's own section names the plugins that changed, linking their changelogs.
The plugin kit keeps a version of its own, which follows the contract a plugin is written against.

## Why

A shipped plugin is never installed apart from the app, so its version only has to say which app it came with, and one number for all of them is one step at a release rather than a choice per plugin.
A plugin that leaves the repository for one of its own then starts versioning on its own.

## Turned down

- A version per plugin, raised when it changes: a release would decide each plugin's bump, for a number nobody installs by.
- The kit on the app's version too: a plugin author reads the kit's version for the contract's changes, which the app's releases do not follow.
