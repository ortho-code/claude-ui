# Every release publishes the plugin kit

- **Date:** 2026-12-30
- **Area:** [The plugin kit's package](../architecture/build-and-checks.md#the-plugin-kits-package)
- **Replaces in part** [0331](0331-the-shipped-plugins-carry-the-apps-version.md): the kit's version follows the contract and is raised at every release of the app as well.

## Decision

From its first publication, each release of the app also publishes the plugin kit to npm, from the tagged commit and after the release's own files are there.
The kit's version is raised for it: the major for a break in the window API or in anything the kit promises, the minor for an addition, and the patch for the rest, a release that changed nothing of the kit included.
What an `experimental` entry gives is no promise, so a change to it raises no more than the patch.
It is published under npm's tag `next`, and `latest` is moved to a newer version only once a plugin outside the repository has been built on it.
npm's registry is reported to put `latest` on a package's first version whatever tag it is given, which npm's docs do not say, so until then an install without a tag may get that first version.

## Why

The package carries the app's own window and the plugins the app ships, so a kit left behind would check a plugin against an app nobody runs any more.
Published before the release, it would describe an app nobody can install yet.
The version tells a plugin's author whether their plugin still fits, which the app's version does not.

## Turned down

- Publishing only when the kit itself changed: its window checks would run on an older window than the app's.
- Publishing from the release's workflow on GitHub: a published version cannot be replaced, so the pack is looked at first.
- Asking for `latest` from the start: it is what an install without a tag gets, before anybody outside has tried the kit.
