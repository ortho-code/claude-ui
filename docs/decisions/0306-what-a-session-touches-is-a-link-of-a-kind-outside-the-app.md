# What a session touches is a link, of a kind outside the app

- **Date:** 2026-12-03
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

A PR and an artifact are two kinds of one link: a kind, a key that tells two apart across sessions, a label, what a list says of it, whether it reads quieter there, where a press on it goes, the session's role on it, and what is known of it now, settled or not.
A link is read from what the app holds when it is asked for, once per query's evaluation, never stored.
Each kind is a folder of its own in `src/kinds/`, a part main and the main window read and a part the window reads, given to the app by its start-ups; the app's own code reads the kinds only through what it was given, never a kind's folder, and fallow's layers refuse such an import anywhere but a start-up.
The row's marks, their lists, the menu's items, the row's tooltip, the filter pills, `has:`, `is:ready-to-finish`, the free words and a section's `hides` are one implementation for every kind.
`has:` lists the kinds, then the note, so the help card reads `pr`, `artifact`, `note`.
Where the link came from is not part of it.
A parent and its children are not links: they are the app's own arrangement of work, beside groups.

## Why

Artifacts came as a second copy of what PRs had, a field on the session, a mark, a menu item, a `has:` value and a pill, each written again by hand, and every further kind, a story, a document, a todo item, would have been a third.
Keeping each kind's code outside the app's is the way to a kind added from outside it, and to GitHub as one kind among others that can be switched off.
What GitHub says of a PR changes without the session changing, so a stored link would be stale or half stored, while reading joins the session with what is known now, as a query's facts already do.
A link is something a session touched, which the app observes; a parent is something you made, which binds its children to its group, folds them and finishes them with it.

## Turned down

- Links stored on the session as main lists it: what GitHub says still has to come from the window's store, so a link would be half stored, and every reader of a session's PRs would filter by kind.
- The kinds inside the app's shared code: taking GitHub out later would mean unpicking the app.
- An ESLint rule for the boundary, beside fallow's layers, which already hold the app's other lines.
- A source on each link, which nothing reads yet.
- Parents and children as a kind of link: they would need marks of their own, the parent's fold among them, and roles that mean an arrangement rather than something touched.
- Artifact titles among the free words in the same change: it would change what a filter finds.
