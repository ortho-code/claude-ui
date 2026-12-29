# A plugin's switch waits for Save, and switches only itself

- **Date:** 2026-12-29
- **Area:** [Links](../architecture/sessions.md#links)

## Decision

Each plugin's block in Settings › Plugins has a switch, which waits for Save like every other control there.
It writes `enabled` in `plugins` by the function `claude-ui plugin on` and `off` write it by (`withSwitched`), and keeps the plugin's options.
Switching one off that others need says in red, before the save, which of them stop working too; switching one on that would not work, for one it needs, itself or through another, says so.
No switch moves another: a plugin whose requirement is off keeps its own switch on, says in red that it is not working and why, and works again once the other is back.
A plugin stopped after throwing twice from one place within a minute is "stopped", not "switched off", since its switch stays on.

## Why

Cancel undoes everything else in Settings, and several switches then go in one save.
Where a plugin's switch stands is what you chose, so it comes back by itself once what it needs is back.

## Turned down

- Switching at once, as the command does: it would be the one control there that Cancel does not undo.
- Switching the plugins that need it off along with it, or the ones it needs on: it changes choices nobody made, and they would not come back on their own.
- A question before the save: the line in the block says the same, where the switch is.
