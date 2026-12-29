# The plugin kit is packed with the app's window and tried outside the repository

- **Date:** 2026-12-29
- **Area:** [The plugin kit's package](../architecture/build-and-checks.md#the-plugin-kits-package)

## Decision

The plugin kit's package holds no source of the app's or its own to compile: it has ES modules with the app's side of the testing and window parts built in, their types, the built window, the shipped plugins as built, the stand-in for main as one script, the worker a plugin's main code runs in, the app's needs-you types and views, and the stand-in plugins.
Its version is its own, from 1.0.0, and its `package.json` names the app it was built from and that app's window API.
It is marked private, so npm refuses to publish it until that is taken away.
A sample plugin with a links script, window code and main code is kept in `packages/plugin-kit/sample/`, and is type-checked, built and tested on the packed kit in a folder outside the repository, by `npm run test:kit` and in a job of CI's that has no checkout.
The files the package should hold are read from the repository and looked for in the pack.
`@claude-ui/plugin-kit/window` promises what a plugin did in a check: what it keeps (`app.keptData`, `app.keptSessionData`) and the addresses the window opened (`app.openedLinks`).

## Why

Inside the repository a file missing from the package is found in the checkout, so only a run without one shows that the package is whole.
The sample cannot reach every file, such as those of a shipped plugin it does not open, so the pack's list is checked as well.
A check on the promised part alone saw what the window draws and not what the plugin did, which only the app's own names for its calls told, and those may change in any version.

## Turned down

- Building the sample as one of the plugins the app ships: it would resolve the kit to its source, which is what the trial must not do.
- Types for the stand-in's state in the page, which some shipped plugins' checks set: they arrange git's answers and the app's own marks, which a plugin outside the app does not.
- A lock file for the sample: it would hold the pack's own checksum, which any change to what is in it changes; the sample gets the versions of its tools this repository has installed.
