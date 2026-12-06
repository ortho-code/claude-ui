# What colours a link is declared as rules over its kind's fields

- **Date:** 2026-12-06
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

A kind may declare its standing: rules, strongest first, each a query over the kind's own fields with the words a list says, how a mark's tooltip counts it, a tone, and optionally the needs-you type that makes the state yours to act on; and who a link waits on, by the session's role on it.
The window reads the rules of each link alone, a rule holding only where every value it names can be told: the first holding that is yours, by its type's roles, inks the link, with that type's look for `again`; with none yours, the link takes the first holding rule's words in `normal`, or `muted` where that rule is, and who it waits on.
A mark takes the strongest ink of its links, in the needs-you categories' order, and counts those that set it; every kind with a standing draws in one ink stylesheet, the app's own PRs included.
A line under a link may carry a moment, which the app writes in the person's language, or mark where the standing's words go, so a plugin writes neither words that depend on the person's roles nor a date in a language it does not know.

## Why

Whose turn a state is depends on the person's needs-you settings, which a plugin is not handed; read by the app from rules, a role changed in the settings recolours a link as it does today, and every source of a kind's links is coloured alike without carrying the rules in its code.
Today's PR colouring is exactly such rules: every status a PR can be in, each role and none, with and without a number of approvals required, comes out the same from the rules as from the code they replace.

## Turned down

- A tone printed per link by the plugin: the simplest, but the plugin would have to be handed the needs-you settings to judge whose turn a state is, or ignore them, and every source of a kind would carry the same judgment.
- Finished lines printed by the plugin: the state's words depend on the person's roles, and a date the plugin writes would ignore the language the app shows dates in.
