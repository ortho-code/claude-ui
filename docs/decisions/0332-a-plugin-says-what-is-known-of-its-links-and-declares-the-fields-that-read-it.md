# A plugin says what is known of its links, and declares the fields that read it

- **Date:** 2026-12-06
- **Area:** [Links](../architecture/sessions.md#links)
- **Partly replaced** by [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) on 2026-12-17: a kind's fields are named by its plugin's full name, the kind's id and the field's name.

## Decision

A plugin's run may print, apart from each session's links, what is known of each link by its kind and key (`known`): its label, details, role, whether it is settled, other names it is found by, the values of its kind's fields it holds, with tokens where a value takes them, and the values it cannot tell now; and why it cannot tell anything now (`problem`).
What is known of a key is laid over that link in every session linking it, replaced key by key by the next run that names it, and dropped once no session links it; while `problem` is set, nothing is known of the plugin's links but their labels.
A kind may declare roles, which give it a field of its own id (`<id>:`, by role, key or name), fields with their values, each a field `<id>.<name>:`, and free words over its links' labels and names; a value printed that its kind does not declare refuses the run's whole output, as any other mistake does.

## Why

What a service says of a link, such as a PR's state, is the same in every session linking it, and changes without any session changing: printed per key, an answer from the service reprints only what changed, and the plugin keeps no map of which sessions link what.
Declared fields let a plugin's kind be queried as the app's own kinds are, while the query language and the window stay the app's: a plugin's code never runs in the window.
A service that cannot be asked tells nothing, so its last answer must not colour a link or match a query, while the name a link was last known by does not go stale and stays.

## Turned down

- What is known printed per session, as `role` and `settled` already are: no new section, but every session linking a link printed again on each answer, and a plugin keeping its own map of sessions to links to know whom to print.
- Fields as code the plugin hands the window: what a query can ask would be anything, at the cost of a plugin's code running in the window.
- `<id>:` for every kind: artifacts and the todo list would gain a field that tells nothing a key search does not.
