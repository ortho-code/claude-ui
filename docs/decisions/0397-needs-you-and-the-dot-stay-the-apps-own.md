# Needs-you and the dot stay the app's own

- **Date:** 2026-12-22
- **Area:** [Principles](../principles.md#the-app-is-the-sessions-the-agents-terminal-and-the-handles)
- **Replaces in part** [0369](0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md): the dot, needs-you and the roll-ups are not plugins; they are part of the sessions, beside the agent's status they draw.
- **Partly replaced** by [0406](0406-what-is-said-of-a-sessions-run-stays-the-apps.md) on 2026-12-22: `app.was-running`, the running list and the attention toasts stay the app's, rather than going with the tabs.

## Decision

Whether a session needs you, and the dot that shows it with the agent's status, are the app's own: the reasons kept per session and their history, the types and categories and the runner that marks a link's changes, what settles a reason, the read mark, Mark as read and Clear needs you, `needs:` and `is:asking`, the strength order and the looks, and every roll-up.
Plugins reach them through the handles the app already offers: types of their own kinds of link, categories, types their code marks and settles, and holds on a session's reasons.
The categories Back to work, Look again and Finish up stay the app's, though only the pull-requests plugin's types file under them today, so a plugin of anyone's can file a type there without requiring another.
The read mark stays the window's, lost at a launch, as before.
Two things this decision does not keep: the reason a session was running when the app closed, `app.was-running`, and the toasts of a tab not on show turning waiting or ready, are the tabs', and go with them when the tabs become a plugin, the first as that plugin's own type; and a list or tab bar of a plugin's reads a session's status, its reasons and the dot through handles built when the session list and the tabs move, where those handles have their first users.

## Why

The app's own events mark and settle a reason: claude asking or ready, a prompt, a tab closed, `/clear` or `/resume` moving a tab, a finish and a delete; and every surface that draws a session reads it.
A plugin would have kept only the stored reasons, behind a handle every surface reads and every one of those events writes, which is needs-you under another name, as a plugin of finishing would have been ([0387](0387-finishing-stays-the-apps-own.md)).
The dot draws the agent's status first, which the app keeps; taking needs-you out of it would make one dot two rules.
Needs-you is already what plugins extend, and setting aside moved out of the app onto those handles with nothing of it left behind ([0394](0394-set-aside-is-the-plugin-claude-ui-set-aside.md)).

## Turned down

- Needs-you as a plugin the app ships, over a core handle for a session's reasons, holds and read mark: the handle is needs-you itself.
- The stored reasons and the marking the app's, the dot and the roll-ups a plugin's: one dot's rule split in two, while the list and the tabs that draw it are still the app's.
- Handles to read a session's status and reasons, and the dot as a component of the plugin kit, built now: no plugin needs them before the session list and the tabs move, and a plugin panel already gets the dot's status through its host.
- The categories only the pull-requests plugin fills moved into it: a plugin filing under them would have to require it.
- The read mark kept across a launch: a change of behaviour nothing asked for.
- `app.was-running` the app's for good, as a launch event: which sessions were running is the tabs' state, and another tab bar may restore differently or not at all.
