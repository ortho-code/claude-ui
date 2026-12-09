# The app's views are a plugin it ships

- **Date:** 2026-12-09
- **Area:** [Views with sections](../architecture/session-list.md#views-with-sections)
- **Replaces in part** [0277](0277-views-ship-as-files-and-are-changed-by-id.md): of the views, the app ships only Everything as its own.

## Decision

Unfinished, Recent, Finished, Review and Now are the views of a plugin the app ships, `claude-ui/views`, named `claude-ui/views/<id>` and listed in its `plugin.json` in that order, so the session list offers them first and starts on Unfinished as before; the app keeps one view of its own, Everything, which it offers after them, so a list always has a view, the views plugin switched off or not.
The bare ids they had, and `grouped` from before views, are read as their new ones: `views` in settings.json is renamed once at launch, a pick kept on this machine is kept again under the new id, and a layout's entry `view`, its sessions panel's `views` and a `session-view`'s `show` are read so with a note naming the new id; a later release stops reading the bare ids.
The app's code names the views plugin only in the one module that reads those old ids (`src/shared/views/moved.ts`).

## Why

A view is a query and a layout a person could write, so by `docs/principles.md` § You can shape it the app's are written as a person's would be, in a plugin that can be switched off, copied or changed; Everything stays the app's, the session list with nothing left out, so switching the plugin off never leaves a list with nothing to show.
The views' own checks moved with them into the plugin, and the app's checks hold the session list on Everything and a fixture plugin's views, so neither leans on the other.

## Turned down

- All six views in the plugin, a list with none in force saying why: a switch in the settings could leave the list empty.
- Everything first among the views: a new install would open on every finished session too.
- The bare ids kept for good: two names for each view.
- No reading of the bare ids: every layout and settings file naming one would break at the update.
- One plugin per view or per theme: nobody asked to switch off one view, and a sessions panel's `views` already leaves any out.
