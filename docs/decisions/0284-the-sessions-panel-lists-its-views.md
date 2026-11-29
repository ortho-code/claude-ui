# The sessions panel lists its views

- **Date:** 2026-11-29
- **Area:** [Recent](../architecture/session-list.md#recent)

## Decision

Which views the session list's view menu offers, and in what order, is the sessions panel's: `views` in its layout entry's options lists their ids, and the menu shows exactly those, in that order, starting on the first until another is picked; what is wrong with the option, such as an id no view has, is greyed in the view menu with why, since the panel's note line sits at the foot of the sidebar, far from the menu, and is a note on the panel as well.
Without the option it offers every view in force, the app's in the order it ships them and then yours by id.
A view no longer has an `order` or an `enabled`, in its file or in `views` in `settings.json`, where either is now a mistake like any field a view does not have; Hide this view, which wrote `enabled`, is gone.

## Why

Where a view shows, and whether it shows at all, is a question about the list that shows it, not about the view: a `session-view` panel names its view by id and has no use for either, and two sessions panels could want different views.
Kept in the view, the order had to be a number every file agreed on, the app's at 10 to 50 so yours could go between them.

## Turned down

- Hide this view writing the panel's list on this machine, beside its picked view: a list kept there would win over a later edit of the layout entry, and a way to bring a hidden view back would be needed too; it waits until the menu can edit the list properly.
- Reading an old `order` or `enabled` with a note rather than refusing it: neither was ever released, so nothing written by a released version carries them.
