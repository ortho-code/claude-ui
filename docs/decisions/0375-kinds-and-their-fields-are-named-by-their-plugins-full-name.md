# Kinds and their fields are named by their plugin's full name

- **Date:** 2026-12-18
- **Area:** [Links](../architecture/sessions.md#links)
- **Replaces in part** [0313](0313-plugins-of-your-own-add-kinds-of-link-and-any-is-switched-off-by-name.md): a plugin with a kind whose id another plugin's kind has is no longer left out.

## Decision

A plugin's `plugin.json` declares a kind by its own id, `"id": "ticket"`, and everything else names it by its plugin's full name and that id, `acme/tickets/ticket`, as [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) asks: a query's `has:` value, the kind's role field `acme/tickets/ticket:` and its fields `acme/tickets/ticket.state:`, another plugin's `adds`, a needs-you type's `of`, a standing rule's `when`, a section's `hides`, `sessionActions`, a link a script prints and what is known of it, and a held link a script is handed or a list's row gives.
A kind's mark is classed by its full name as CSS writes it, each `/` as `--`, as a plugin's tokens are named: `acme--tickets--ticket-badge`.
Two plugins may each have a kind of one own id, and a kind may have the id of one of the row's own marks.
What the app keeps itself, `sessionActions`, `views` and the queries in `needsYou` in `settings.json`, the held links, each reason's link, what the needs-you types saw and the filter you left typed, is renamed once at the first launch of this version, each bare name that exactly one plugin read has.
A bare name anywhere else is not read: a query naming one has a problem saying the full name, a manifest a problem saying it in `adds`, and a script's output naming one is refused with the kinds it adds.

## Why

[0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) says what is named in full; this says how a file writes a name, which names the app moves itself, and how an old name is told apart from a new one: a full name holds two `/`, a bare one none.
Declaring by the own id is how a view's file has named its view since [0349](0349-the-apps-views-are-a-plugin-it-ships.md), and a query then reads the same wherever it is written.

## Turned down

- A plugin naming its own things by their own ids in its own files and script: a rule's query would read differently by whose file it is in, and a query copied into the filter would find nothing.
- One class for every kind's mark with the full name in an attribute: every other mark is classed by its name.
- Bare names read for a release with a note: a note has no place in the view checks, the view menu, Settings and the filter, which carry problems only, and two people would have been spared one edit.
- Bare names read for good: two names for one thing.
