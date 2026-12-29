# The plugin kit declares its testing part, and the app implements it

- **Date:** 2026-12-29
- **Area:** [Build](../architecture/build-and-checks.md#build)
- **Replaces in part** [0329](0329-a-plugin-is-written-against-the-plugin-kit-package.md): the testing part's code is the app's, behind an interface in the package.

## Decision

What `@claude-ui/plugin-kit/testing` gives a plugin's tests is declared in the kit (`packages/plugin-kit/src/testing/interface.ts`), in types of its own, and implemented by the app in `test/plugin-kit/testing/`, which the compiler holds to that interface.
The kit imports the implementation by one name, `#app/testing`, which leads to the app's source wherever the tests run, its type the kit's own declaration; the package is to carry it built.
What a test is given of a plugin it read is what a test asks about; what only the window's checks need, its panel types and its view files, the app keeps beside it.
`runPlugin` takes the plugin alone, which knows its folder, and runs the script its manifest names where there is no TypeScript of that name beside it, so a plugin written in JavaScript can be tested too.
The kit is type-checked by a project of its own, `packages/plugin-kit/tsconfig.kit.json`, without the app.

## Why

These functions do what the app does by the app's own code, over forty of its modules, the query language among them, which the kit neither can reach from outside the repository nor should own.
An interface shows a change to what plugins are promised as a change in the kit, and lets the app's code behind it move freely.
A name starting with `#` is one Node keeps for a package's own use, so it can be no other package's.

## Turned down

- Moving the app's modules into the kit: it would own the query language and half of `src/shared`.
- The implementation under `src/`: it is in no build of the app, and the window part's builds on the window checks' own support code, which is under `test/`.
- A `tsconfig.json` for the kit by that name: esbuild and Playwright take the nearest one for the names it gives, and one that stands without the app gives no `#app/testing`.
