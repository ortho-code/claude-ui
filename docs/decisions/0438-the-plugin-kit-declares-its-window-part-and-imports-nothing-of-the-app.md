# The plugin kit declares its window part, and imports nothing of the app

- **Date:** 2026-12-29
- **Area:** [Build](../architecture/build-and-checks.md#build)
- **Replaces in part** [0329](0329-a-plugin-is-written-against-the-plugin-kit-package.md): the window part's code is the app's, behind an interface in the package.

## Decision

What `@claude-ui/plugin-kit/window` gives a plugin's window checks is declared in the kit (`packages/plugin-kit/src/window/interface.ts`), in types of its own, and implemented by the app in `test/plugin-kit/window/`, which the kit imports as `#app/window`, as [the testing part](0437-the-plugin-kit-declares-its-testing-part-and-the-app-implements-it.md) is.
It promises what a plugin's check says of itself: the plugins in use and what their runs printed, sessions, what a plugin keeps, settings and a layout to boot with, and the finders for rows, tabs and menus.
Whatever speaks of the window and main in the app's own terms is given by `@claude-ui/plugin-kit/window/experimental`, which may change in any version: the calls the window makes to main and the events it hears by their names in the app, and what the stand-in for main answers the plugins the app ships, such as a checkout's changes.
Nothing in the kit imports the app's `src/` or `test/`: the kit's own project has the kit's source as its `rootDir`, so the compiler refuses such an import from its TypeScript, and the plugin build runs it.
A plugin's checks boot with the plugins they name and the shipped ones every check has in use, and no longer with the app's own fixture plugin, `acme/tickets`, which the app's own checks add themselves.

## Why

The kit can be published only once it stands without the app's source, and the window's checks use more of the app than any other part.
Promising the names of the app's own calls would make each rename in the app a break for every plugin's checks, while the shipped plugins need them now.

## Turned down

- One entry, with the changing part marked in comments: an import says which part a check leans on, where a comment is missed.
- The app's own types of a session, a layout and a settings file in the interface: they carry what only the app reads, and lead to most of `src/shared`.
