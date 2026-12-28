# A plugin declares a nesting the list draws

- **Date:** 2026-12-22
- **Area:** [The nesting drawn](../architecture/session-list.md#the-nesting-drawn)
- **Replaces in part** [0297](0297-a-parents-children-nest-under-it.md): a view nests with `nest`, by the nesting the setting `nesting` names, rather than with `nestUnderParents` by your pieces of work alone; `nestUnderParents` is still read as `nest`.
- **Partly replaced** by [0417](0417-what-a-tab-bar-needs-stands-apart-in-the-window-api.md) on 2026-12-28: `app.sessions.nestingDrawn` is `app.structure.nesting`.

## Decision

A plugin may declare in its manifest's `nestings` sessions drawn under a head, one level deep, over its parts (window API 1.9): where a head's part says it is one, where a session's part names its head, and `headName`, the word its hub's tooltip names a head by.
A view that nests draws one nesting at a time, the one the setting `nesting` names by its full name: `claude-ui/parents/work`, your pieces of work, which the app keeps itself until a plugin of its own declares them, unless you name another; one no plugin in force declares nests nothing.
Everything that draws a nesting reads it from one place, beside the groups: the drawing rule that puts a nested session in its head's group, the list's nesting, the "Finished N" line, a head's fold, Show in list, the hub on a row and a tab, a finish's toast and a session's `nestedUnder`; a child's mark, `is:parent` and `is:child` stay your pieces of work's own, and move with them.
The hub stays the app's, drawn for every nesting's heads, since its press folds the list's rows.
The app's parent items, and its finish's widening by a parent's children, hold only while your pieces of work are the nesting drawn; `app.sessions.nestingDrawn()` tells a plugin whether its own is.
A view says it nests with `nest`; `nestUnderParents`, its older name, is read the same.

## Why

Your pieces of work are to become a plugin the app ships, and the list is still the app's, so the nesting it draws has to come from a handle any plugin can fill, declared rather than registered by code, so the first draw is already nested, as a grouping is ([0400](0400-a-plugin-declares-a-grouping-the-list-and-the-tab-bar-draw.md)).
Claude Code's background sessions under the session that started them, and forks under their origin, are the same shape, so the handle is not parents under another name.
One nesting at a time keeps one answer to what a row is drawn under; which one is a setting.
A field of the app's view format that named a plugin's concept would read wrong once parents are a plugin.

## Turned down

- The hub as the plugin's mark, its press asking the list to fold through a new handle: a fold is the list's, and every nesting needs one.
- The hub's tooltip from the plugin's code: the word for a head is enough, and needs no handle on a control the app draws.
- Every nesting in force drawn: no second nesting to try it on.
- Renaming `nestUnderParents` now, with a problem for the old name: it moves with the parents plugin, so a view file is asked to change once.
