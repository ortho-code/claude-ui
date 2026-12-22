# Finishing a parent finishes its work

- **Date:** 2026-12-02
- **Area:** [Parents](../architecture/session-list.md#parents)
- **Partly replaced** by [0403](0403-a-plugin-widens-a-finish-and-an-unfinish.md) on 2026-12-22: finishing a parent takes its children only while your pieces of work are the nesting drawn, and a plugin's rule widens a finish beside it.
- **Partly replaced** by [0404](0404-parents-are-the-plugin-claude-ui-parents.md) on 2026-12-22: the question is the parents plugin's option `ask`, rather than the app's setting `askBeforeFinishingParent`.

## Decision

Finishing a parent finishes every unfinished child of it, whichever way it is finished: a session's menu, a tab's leave button, a close's message or selecting several.
Where it takes any child, it asks first, naming them and saying how many have a tab, while `askBeforeFinishingParent` is on, as it is by default; from selecting several it asks anyway where it would finish a child that was not ticked.
The app records which children finished with their parent, so making the parent unfinished, in any way, brings them back, and a child finished on its own earlier stays finished.
Its message comes once, when every claude among them has gone, with one Undo for all of it; one whose finish is called off is left out.
A parent's finished children are a "Finished N" line under it where a view nests, which shows them in place.
A child can still be finished on its own; a child that is not part of the work is detached first.

## Why

A piece of work is done when its head is done, so finishing the head and then each session under it one by one would be the busywork the parent is there to save.
Asking always, rather than only when a tab or a running claude would be lost, keeps one press meaning one thing; the setting is for whoever trusts it.
Selecting several is a statement of exactly what to act on, so finishing a child that was not ticked asks whatever the setting.
Without a record of what went with the parent, unfinishing it could not tell the children it took from those finished before.
Without the line, a parent's finished children would vanish from Everything with no trace of the work they did.

## Turned down

- Select its sessions… on a parent, opening selecting several with the parent and its children ticked: a parent would be a shortcut for a selection rather than a piece of work.
- Asking each time whether to take the children: a choice added to an act that has none.
- Ticking a parent ticking its children: Set aside, Keep, Stop and Close tab would then reach sessions not ticked.
- A finished child always shown, muted, under its parent: it undoes what finishing is for.
- A toast for what was not running and one more for each claude as it goes, as a batch from selecting several raises: the last toast's Undo covers only one session, so the piece of work cannot be undone as one.
