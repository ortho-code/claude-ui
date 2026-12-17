# A plugin draws the app's components through `look` alone

- **Date:** 2026-12-17
- **Area:** [Processes](../architecture/processes.md#processes)
- **Replaces in part** [0354](0354-a-plugin-draws-with-the-apps-tokens-its-own-and-the-apps-components.md): `look` is written out as an interface of its own rather than read from the components, and it is the only way a plugin reaches their code.
- **Replaces in part** [0361](0361-the-explorer-is-a-plugin-the-app-ships.md): the plugin kit gives no components to bundle, so a plugin's window of its own loads those `look` hands out, with their stylesheets, rather than every component the kit gave, and the build of a shipped plugin's window code refuses one of the app's stylesheets rather than leaving it out.

## Decision

A plugin's window code draws the app's components through `app.look` alone: its menus, kebab and word buttons, cards, tooltips, tabs, header buttons, view button, resizer, modal dialog, collapse-all and icons.
The plugin kit gives their shapes as types, `LookKit` among them, and none of them as code, and the build of a shipped plugin's window code fails on one that reaches a component or one of the app's stylesheets, through the kit or otherwise.
`LookKit` is written out member by member, each a property rather than a method, so a change to a component that would break a plugin, a parameter narrowed among them, fails where `look` is built, while one that only widens it passes.

## Why

The Explorer bundled the app's menu from the kit, and the menu reads the app's store: the copy read a store of its own that nothing ever filled, so its menus read `unavailableItems` as its default whatever the settings said, though no Explorer menu item was unavailable yet, and a menu meant to change while open, its jump menu and each checkout's kebab, never heard a change.
A component drawn by the app reads the app's own state, whichever plugin draws it.
`look` read as the type of the components passed every change of theirs on to the window API, a breaking one too, noticed only where a shipped plugin's code happened to use that part.
Written out with methods it would still have let a parameter narrow unnoticed, since TypeScript compares a method's parameters both ways.

## Turned down

- Keeping the components in the kit and making them read no store: the settings a menu follows would have to reach every plugin by hand, and the next component to read the store would bring the copy back.
- Writing the interface out by hand without building `look` against it: nothing would hold the two together.
