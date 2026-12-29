# The plugin kit gives window code its types apart from the helpers it bundles

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Partly replaced** by [0368](0368-a-checkouts-changes-are-an-app-service-the-plugins-share.md) on 2026-12-17: the helpers no longer hold the watch of a working tree and the reads of a checkout's changes, which a plugin follows through `app.checkouts`; and by [0436](0436-the-plugin-kit-owns-the-helpers-window-code-bundles.md) on 2026-12-29: the helpers are the kit's own rather than the app's, and in two entries.

## Decision

The plugin kit gives a plugin's window code the types of what it is handed as `@claude-ui/plugin-kit/app`, with nothing in it that runs, and the app's own helpers it bundles as `@claude-ui/plugin-kit/app/helpers`: the run gate a panel runs by, a store, the watch of a working tree and the reads of a checkout's changes.
None of those helpers holds the app's state: the build of a shipped plugin's window code fails on one that reaches the app's store, as on one that reaches a component ([0364](0364-a-plugin-draws-the-apps-components-through-look-alone.md)), and what a plugin reads of the app's state comes through `app`.
Moving the API's types into the kit itself, so the app imports them from there, waits for the kit to be published.

## Why

The window API's types are the contract a version promises; the helpers are code a plugin carries in its own bundle, fixed at the version it was built with.
Given together, nothing said which of the two a name was, and the run gate brought the app's store into both shipped plugins' bundles through the app's own reads of a view, a store of their own that nothing filled.
Apart, a name from `…/app` costs a plugin nothing in its bundle, and one from `…/app/helpers` is code it carries, which can hold no state of the app's.

## Turned down

- Moving the contract into the kit package now: a large move of the app's shared code with no reader outside the repository yet.
- Leaving the kit as one part, held only by the build check: the check would keep the store out, but a plugin's author could still not tell the contract from the code they carry.
