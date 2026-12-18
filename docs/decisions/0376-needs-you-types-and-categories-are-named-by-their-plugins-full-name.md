# Needs-you types and categories are named by their plugin's full name

- **Date:** 2026-12-18
- **Area:** [Status cues](../architecture/status-cues.md#status-cues)
- **Replaces in part** [0318](0318-a-plugin-adds-needs-you-types-of-its-own-kinds.md), whose types took an id no type of the app or of a plugin read before had, and [0344](0344-a-plugin-may-carry-needs-you-categories.md), whose categories did, and which turned down a plugin's category named after its plugin.

## Decision

A plugin's needs-you file declares a type or a category by its own id, without a `/`, `"id": "pr.merged"`, and everything else names it by its plugin's full name and that id, `claude-ui/pull-requests/pr.merged`, as [0370](0370-everything-a-plugin-adds-is-named-by-its-full-name.md) asks: `needsYou`, `looks` and `strength` in `settings.json`, `needs:` in a query, a type's `category`, a standing rule's `type`, and a session's stored reason.
The app's own types and categories, such as `app.reminder` and `back-to-work`, keep their bare ids; a plugin's own id may now be the same as one of them, or as another plugin's.
What the app keeps itself, the entries of `needsYou`, `looks` and `strength`, each stored reason's type and what the needs-you types saw by type, is renamed once at the first launch with the kinds of [0375](0375-kinds-and-their-fields-are-named-by-their-plugins-full-name.md), each bare name that exactly one plugin read has and the app does not.
A bare name elsewhere is a mistake: in a needs-you file's `category` and a query's `needs:` its message gives the full name where exactly one plugin in force has it, a standing rule's bare `type` is refused with its own plugin's full name as the example, and one written in `settings.json` after the move is named as an id there is not.

## Why

As [0375](0375-kinds-and-their-fields-are-named-by-their-plugins-full-name.md) for kinds: a name means the same whatever else is installed, and a category named after its plugin goes with it by its name too.
Leaving out the app's own names from the rename keeps a plugin's type sharing an id with one of the app's from taking the app's reasons and settings over.

## Turned down

- A type keeping a bare id that the first plugin to take it holds: what 0318 did, which leaves a plugin out, or a type of it, depending on what else is installed.
- A plugin naming its own types and categories by their own ids in its own files, such as a standing rule's `type`: a name would read differently by whose file it is in.
