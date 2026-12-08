# Needs-you types are queries

- **Date:** 2026-12-05
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)
- **Partly replaced** by [0328](0328-prs-are-plugins-the-app-ships.md) on 2026-12-08: no answer is looked at again quietly, so a change to a plugin's options, such as the approvals a repository needs, can mark once the plugin runs again; a PR's types are looked at when its plugin's links change, as every kind's are.

## Decision

A needs-you type that fires per link says the kind of link it is of, `of`, and the query a link starts to match when it fires, `when`, in the words of the query field; it may also say `from`, a query the link must have matched the last time it was seen, `roles`, the link's roles it marks for, and `settles`, whether its reasons also go once the query stops matching (`"stops-matching"`, the default) or stay (`"stays"`).
The nine PR types are such queries, `pr.state:checks-failed` and the like, and the app's own types, claude asking, the app closing while a session ran and a set-aside moment coming, still fire on their events.
One rule marks for every type: the query is read of one link alone, a link starting to match marks every unfinished session linking it where the type is on and lists the link's role, a link seen for the first time marks nothing, and what each type last saw of each session's link is kept in `meta.json` (`needsYouSeen`).
A field's value may carry tokens, and a new token while the query still matches marks again; a value the kind cannot tell now forgets what was seen of the link, so it coming to be known marks nothing.
A reason of a type that settles when it stops matching is settled once its query, read on `when` alone, no longer holds; every reason also goes by your act, its type switched off, or a newer reason of its link.
Each answer first looks again, quietly, at the one before with the types and the settings as they are now, so a change you make, to the types, `needsYou` or a setting, while the app runs or while it is closed, marks nothing by itself; `needsYou` may change a type's `when`, `from`, `roles` and `settles`, each query checked as the shipped ones are.
The kind of link decides when its types are looked at and adds what is its own: for a PR, GitHub's polling after each answer, the order its types lead in, and a conflict GitHub is still working out read as what was seen.

## Why

GitHub's marking was code of its own, a list of conditions, a rule for each change that marks again and a list of what GitHub can take back, so no other kind of link could mark a session, and GitHub could not leave the app's core without taking it along.
As queries, the types are files anyone can read and change, a plugin's kind can bring its own later, and the marking is one rule for every kind.
Read per link, `pr:own pr.state:changes-requested` holds only where one PR is both, and a second PR coming into a state marks while the first is in it already.
Tokens say what was a rule of its own, a second request for changes, and `from` says what was another, a PR open again, without a state that holds for one answer, which a filter would show.
Settling read from the state as it is now, rather than from a change seen, keeps settling a reason that stands where nothing was seen to change, as after Undo.
Roles say whom a type marks rather than whether its query matched, so a role coming to be known marks nothing.

## Turned down

- A type evaluated per session only: a second PR in a session coming into a state would mark nothing while the first is in it.
- A plugin printing its own reasons per session: every plugin would repeat the first sighting, the settling and the roles, and a change by id would reach into its code.
- A state that holds for the one answer that saw the change, for reopened and a new request: a filter on it would show a state lasting a few minutes.
- `"by-you"` for a type whose reasons stay: it would promise that only your act takes one away, which a newer reason of its link does too.
- Every value a kind cannot tell answered by the kind alone: a conflict being worked out can be, read as what was seen; a field coming to be known cannot, since only what was seen of the link can say it marks nothing.
- Your own types and a plugin's types in the same step: each brings questions of its own, and the type's shape already takes them without a change.
