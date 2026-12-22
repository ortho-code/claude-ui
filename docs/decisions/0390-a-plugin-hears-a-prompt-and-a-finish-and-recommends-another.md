# A plugin hears a prompt and a finish, and recommends another

- **Date:** 2026-12-22
- **Area:** [A plugin that requires another](../plugins.md#a-plugin-that-requires-another)
- **Extends** [0316](0316-a-plugin-may-require-another-and-add-links-to-its-kinds.md): beside what it requires, a plugin names what it recommends.

## Decision

A plugin's window code hears two steps in a session's life through `app.sessions` (window API 1.8): `onPrompt`, the session a prompt you typed went to, by the rule that settles needs-you on a prompt, so never a turn claude started itself; and `onFinish`, the sessions a finish finished once it is written, its listener answering, where it wants one, what the finish's Undo calls once they are unfinished again.
A finish made by the Undo of Unfinished in the bar of selecting several is heard too, with no Undo after it to call back.
A plugin with window code may name in `recommends` the plugins it works with while they are in force: `app.recommended(name)` answers what that plugin's `activate` answered while its code is loaded, and null otherwise; a plugin recommended is not loaded first and keeps nobody out of force, and one plugin cannot both require and recommend another.

## Why

A plugin that keeps a mark on a session, such as one setting a session aside, has to take it off when you act on the session or finish it, and put it back when the finish is undone; finishing is the app's own (0387), so the plugin hears it rather than reading another plugin.
A plugin that uses another only where it is there, such as setting aside offering to edit a note while notes are on, would otherwise have to require it and go whenever it is switched off.

## Turned down

- A watch of which plugins are in force: a recommender asks at the moment it needs the other, and no plugin yet needs to hear the change.
- Loading a recommended plugin first: two plugins recommending each other would wait on each other, and nothing a recommender does at its start needs the other.
- The finish's Undo restoring a plugin's session data itself: the plugin knows what it took off, and data another plugin wrote meanwhile would be overwritten.
