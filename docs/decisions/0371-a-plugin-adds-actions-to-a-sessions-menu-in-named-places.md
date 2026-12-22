# A plugin adds actions to a session's menu, in named places

- **Date:** 2026-12-17
- **Partly replaced** by [0396](0396-a-plugins-actions-come-in-the-order-it-registers-them.md) on 2026-12-22: a plugin's own items in a place come in the order it registers them, not by their full names.
- **Area:** [A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)

## Decision

A plugin's window code adds items to a session's menu with `app.actions.register`, on every surface that builds the menu, the session's row, its tab and a panel's row naming it, since the window API's 1.3.
The menu's items sit in named places, `open`, `linked`, `organise`, `copy` and `leave`, which the app's own items use too, and an action names the place it goes in: after the app's own items there, the plugins' items by their full names, `<vendor>/<name>/<id>`.
An action says whether a finished session's menu has it, is asked for its item each time a menu is built, with the session and the surface it was opened on, and may answer an item that is unavailable, with its reason, or none for that session.

## Why

Acting on a session is what most of the app's features beyond the sessions do, so each can move into a plugin, Copy session id first.
Named places keep a plugin's item among the items it belongs with, so a copy lands by Copy session id rather than in a block at the end, and the app's own items, named in the same places, are where a later plugin of the app's takes them over.
The code registers rather than a manifest declaring, since what an item says and whether it can be taken depend on the session at the moment the menu opens.

## Turned down

- A plugin's items in one block after the app's: an item would sit apart from those it belongs with, and an item that moves out of the app into a plugin would change its place.
- A declared form in the manifest: a label and a reason that depend on the session need code, and a plugin with window code already has it.
- An `order` number per action: the full names give a stable order, and a number can be added later without breaking an action.
