# The Explorer keeps the repositories it found, and looks again in the background

- **Date:** 2026-12-23
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)
- **Extends** [0247](0247-the-explorer-shows-every-checkout-of-the-session.md): when the repositories inside the folder it looks in are found.

## Decision

The Explorer's main code keeps, for each folder, the repositories inside it that its last scan found, for as long as it runs, and a read of the panel takes that answer rather than scanning.
A folder is scanned when a panel first reads it, again every hour while a panel looking in it is shown, and when **Find repositories again**, the last item of the scope's menu, is picked; a panel reads again when a scan found other repositories than before.
At most one scan of a folder runs at a time.

## Why

The panel reads on every Refresh, every switch and every turn's end, and a scan on each of those made any depth beyond a few folders slow in a large folder; with the scan off the read's path, how deep it looks no longer slows the panel.
A new repository is rare, so it waits for the next hourly scan or the menu item, rather than a scan after every turn of a panel that is usually on show.
The menu item, rather than a button at the end of the row over the list, keeps that row on one line in a narrow panel and says in words what it does.

## Turned down

- A scan after each turn's end: the panel is usually on show, so it would scan after every turn for something that rarely changes.
- Watching every folder scanned for a new repository: one watch per folder, about two hundred thousand for a large development folder, kept up as folders come and go.
- A button beside the collapse-all and the jump: a third icon wraps the row in a narrow panel, and an icon would not say what it does.
