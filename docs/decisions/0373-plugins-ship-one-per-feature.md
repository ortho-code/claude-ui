# Plugins ship one per feature

- **Date:** 2026-12-18
- **Area:** [Plugins the app ships](../guide/shipped-plugins.md)

## Decision

Each feature the app moves out of itself becomes a plugin of its own, named for that feature, as notes, pins and set aside are each to become one when they move, so each can be switched off, copied or replaced alone.
Copy session id is the first, as `claude-ui/copy-session-id`, its one action `copy`.
It goes where it sat in a session's menu, in the menu's `copy` place, on every surface and on a finished session's menu, and its window code loads as the window starts.

## Why

A feature switched off alone leaves the others as they were, and a plugin of your own can take one feature's place without taking the others' too.
Where two features work together, they meet through what the app offers every plugin, as plugins stand apart where they can ([0356](0356-plugins-stand-apart-where-they-can.md)).

## Turned down

- One plugin for notes, pins and set aside: switching one off would switch off all three, and replacing one would mean replacing all three.
- A plugin holding the actions on a session that belong to no other feature, `claude-ui/session-actions`, Copy session id first: switching it off for one action would switch off every action that joined it later, and replacing one would mean replacing them all.
