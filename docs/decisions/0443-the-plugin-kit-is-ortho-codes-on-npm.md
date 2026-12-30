# The plugin kit is `@ortho-code/claude-ui-plugin-kit`

- **Date:** 2026-12-30
- **Area:** [The plugin kit's package](../architecture/build-and-checks.md#the-plugin-kits-package)
- **Replaces in part** [0329](0329-a-plugin-is-written-against-the-plugin-kit-package.md): the package a plugin is written against has this name, where it was `@claude-ui/plugin-kit`.

## Decision

The plugin kit is named `@ortho-code/claude-ui-plugin-kit`, on npm and in every import of it, inside the repository too.
Its folder stays `packages/plugin-kit/`, and the plugins the app ships keep `claude-ui` as their vendor.
Decisions taken before this one name it `@claude-ui/plugin-kit`.

## Why

The repository is `ortho-code`'s on GitHub, and a scope on npm holds every package of its owner, not the app's alone.
A plugin's author imports the kit by its name, so a new name after the first publication would break every plugin; before it, nobody outside the repository has one.

## Turned down

- `@claude-ui/plugin-kit`: a scope of the app's own, for a single package.
- `@ortho-code/plugin-kit`: it does not say what the plugins are for.
