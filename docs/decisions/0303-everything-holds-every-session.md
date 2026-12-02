# Everything holds every session, and the unfinished ones are Unfinished

- **Date:** 2026-12-02
- **Area:** [Recent](../architecture/session-list.md#recent)

## Decision

The app ships a view that holds every session, finished ones among them, with no query of its own, so a filter on it reaches any session: Everything, id `everything`, by project and group, each parent's children under it.
The view that held the sessions not finished (`-is:finished`), which was Everything, is Unfinished, id `unfinished`, as it was otherwise.
The app's views come in the order Unfinished, Everything, Recent, Finished, Review, Now, so a session list with nothing picked starts on Unfinished, as it started on the same sessions before.
A pick of `grouped` from before views is read as `unfinished`.
A sessions panel's `views` may leave Everything out, as it may any view.
A parent's "Finished N" line holds only the finished children the view's own query leaves out, so Everything draws them as its other children, and a filter that leaves one out there does not bring the line back.

## Why

With a layout whose `views` left Finished out, no view the app ships listed a finished session, but for a parent's under its "Finished N" line, and a filter `is:finished` on Everything found nothing, since Everything did not hold every session.
A view's id says what it holds, as its name does, so the id moved with the name: `everything` in a layout or in `settings.json` now means every session, and `unfinished` what it meant before.
Finished sessions are put away, so a list that starts with them among the rest would be noise.

## Turned down

- Keeping the id `everything` on the renamed view, which needs no step on upgrade but leaves an id saying the opposite of its name.
- Open, Active or In progress as the renamed view's name: Open is a tab's and a PR's state, Active reads as the `active:` field, In progress as running.
- A sessions panel's `views` that cannot leave Everything out: the layout says what its panel shows.
- Starting the list on Everything, which would put finished sessions in every list that has no pick.
- Rewriting a person's layout or `settings.json` on upgrade: those files are theirs; the upgrade notes say what to change.
