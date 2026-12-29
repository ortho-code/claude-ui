# Settings has a block for every plugin

- **Date:** 2026-12-29
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

Settings › Plugins has a block for every plugin, by title, whether it is in force, switched off or left out, with its version beside its name where its manifest reads.
What it is, what it adds and who made it are in a popover behind an i after its title, which opens over the list.
A plugin left out says why in red in its own block and marks the section; one switched off keeps its place, dimmed, and a manifest or script of it that does not read is said quietly and marks nothing.
What is no plugin, a folder in the wrong place or a name no plugin has, is still named under the list.
What it adds is read from its files alone: its kinds of link, needs-you types and categories, views, panel types, openers, groupings and nestings; its fields of the query, sorts and marks are left to its description.

## Why

A plugin without options or window code had no block, and one switched off showed nowhere, so nothing in the app said which plugins there are.
A description on every block made the list long and hid its options, while it is read once.

## Turned down

- The description in the block, always or unfolded there: always shown it is what stands out most, and unfolding it moves every block under it.
- A tooltip: it only repeats what can be read without it ([0225](0225-a-tooltip-only-repeats.md)), and this text is nowhere else.
- What a plugin's code adds as it runs, such as a button: its manifest does not say it, and one switched off runs none, so its description is what tells it.
