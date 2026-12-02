# The view menu picks the view the list shows

- **Date:** 2026-11-28
- **Area:** [Recent](../architecture/session-list.md#recent)
- **Partly replaced** by [0284](0284-the-sessions-panel-lists-its-views.md) on 2026-11-29: the menu lists what the sessions panel's `views` option names, and Hide this view is gone.
- **Partly replaced** by [0301](0301-everything-holds-every-session.md) on 2026-12-02: a pick of `grouped` is read as `unfinished`, the view `everything` was renamed to.

## Decision

A menu on the row under the sidebar's header, naming the view on show, takes the Grouped / Recent switch's place: it lists every view in force that is on, the app's and yours, by their order, the one on show ticked, and the session list draws whichever is picked, by project and group, flat, or under its sections.
After the views it offers Hide this view, which switches a view the app ships off with `views` in `settings.json`, and Open views folder, the config folder's `views/`.
The views are the sessions panel's views by their ids, kept as any panel's pick is; a pick of `grouped` from before is read as `everything`, never written back.
What draws the list again follows the view's own queries as it follows what is typed.

## Why

With views a person can write, two fixed buttons cannot say which one the list shows; a menu holds any number, and names the one on show where the buttons named two.
Every view in the menu, Now and the review included, is the one list drawing what a view says, so a view of yours needs no panel of its own to be seen.

## Turned down

- Buttons, one per view: they stop fitting in a 320px sidebar at the third.
- Hide this view writing `"enabled": false` into a view file of yours: the app writes only `settings.json` and its own `.local.json` files in the config folder, so a view of yours is switched off in its own file.
- A kept `grouped` written back as `everything`: the pick a panel reads can be its layout entry's, and a pick kept in its place would win over a later edit of that entry.
