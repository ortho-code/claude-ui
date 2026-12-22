# A plugin widens a finish and an unfinish

- **Date:** 2026-12-22
- **Area:** [The nesting drawn](../architecture/session-list.md#the-nesting-drawn)
- **Extends** [0390](0390-a-plugin-hears-a-prompt-and-a-finish-and-recommends-another.md): `onFinish`'s listener is given the whole act beside the sessions each write finished.
- **Replaces in part** [0299](0299-finishing-a-parent-finishes-its-work.md): finishing a parent takes its children only while your pieces of work are the nesting drawn.

## Decision

A plugin's window code widens a finish a press asks for with `app.sessions.widenFinish(rule)` (window API 1.9): before the finish, the app asks every rule once with the sessions asked for, and whether they are the rows the bar of selecting several acts on; a rule answers more sessions the finish takes and, where it should ask first, a title and lines, or null.
The app leaves out what is finished already, asks one question where any rule asks, one rule's title or how many sessions it finishes for several, every rule's lines and then its own line of what has a tab that closes, and, where that takes sessions beyond those pressed, finishes it all as one act, with one toast and one Undo.
It widens every unfinish with `app.sessions.widenUnfinish(rule)`: a finished row's Unfinished, the bar's, a finish's Undo, a reopen and a resume in claude all go through one path, which brings back the sessions the rules name that are finished, in one write.
`onFinish`'s listener is given the act, every session the finish was asked to take, one later left out or called off included, beside the sessions each write finished, since a session whose claude was asked to leave is written at its exit, after the rest.
A rule that throws, or answers another shape, is named with the plugin as a throw is, and the finish or the unfinish goes on without it.
The app's own widening by a parent's children holds only while your pieces of work are the nesting drawn; an unfinish brings back what went with a parent whatever is drawn, so nothing is left finished that went with one.

## Why

The finish is the app's ([0387](0387-finishing-stays-the-apps-own.md)), and a piece of work changes it, so a plugin that keeps pieces of work needs a handle on it; this handle holds no relation, nesting or mark, only more sessions and a question, so the app keeps its one write, one question, one toast and one Undo.
Told the whole act, a plugin can record which session went with which without remembering what its rule answered, which a finish called off would leave behind.
Widening a finish by a nesting that is not drawn would finish sessions the list does not show under the one pressed.

## Turned down

- A rule asked until nothing more comes: a piece of work is one level deep, and one round keeps the question predictable.
- A plugin remembering what its rule added: a finish called off, or a claude that never leaves, leaves it stale.
- A question per plugin: a press would be asked several times about one finish.
