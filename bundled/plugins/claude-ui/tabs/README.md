# claude-ui/tabs

A plugin the app ships: a tab per open session in the strip above the terminal, clustered by project and group in the order the session list uses, each with its session's dot, its marks and its button, reordered by dragging within its row, folding to the row of the tab on show, and the open tabs put back at launch.

Its one option, `button`, says what the tab's button does: `stop-close` (stop a running session, then close its cold tab, the default), `stop-finish`, `close`, `finish`, or `none`; `plugins` in the app's `settings.json` sets it, and switches the plugin off by its name, `claude-ui/tabs`.
Switched off, the app has no tab bar: a press on a session's row shows it in the terminal, the other sessions go on running out of sight, each stopped or finished from its row's menu or the bar of selecting several, and a launch puts back no tab, starting again out of sight the sessions that were running only where the setting `runningSessionsAtLaunch` says `start`.

## What it adds

- **The tab bar**, in the terminal area's strip: a tab per open session, its dot, its marks, its name and its button, its menu on the kebab and a right-click; a press on a tab opens its session, and a press on the name of the tab on show while you type in its terminal shows its session in the list.
- **Its order**, yours: a tab dragged within its row stays where you put it, and an Undo of a close or a finish puts a tab back where it stood.
- **Its fold**, from the chevron on the line under it: one row, the row of the tab on show, a hidden tab that asks for you turning the chevron into its dot.
- **Close tab** in a session's menu, between Stop session and Finished, and in the bar of selecting several, for every ticked session whose Close tab is available, the cold ones at once with one toast whose Undo puts them back, a running one once its claude has gone.
- **Where each project returns to**: switching to a project where nothing runs selects the tab you were last in there.
- **`is:claude-ui/tabs/open`** in a query, a session with a tab, which the filters' Working pill writes; and the muted edge of its row in the list while nothing runs behind its tab, a mark drawn as the edge.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since the launch puts back its open tabs and the strip draws its bar.
It keeps its own data (`app.data`): `{ "open", "returnTo", "expanded" }`, the open sessions' ids in the bar's order, by project the session it returns to, and the fold.
It holds its open sessions in the terminal area (`app.terminalArea.hold`), so a cold one stays; it follows the sessions the terminal area holds (`app.terminalArea.runs`), so a session opened from the list gets a tab and one that ends, closes, finishes or is deleted leaves it; and it answers the project switch (`app.terminalArea.returnTo`).
Its bar goes in the strip with `app.terminalArea.setBar`, drawn with the app's own tab, dot, marks, drag and fold (`app.look`).
It keeps a part beside each open session, `{ "open": true }`, which the field reads.
What the app kept of the tabs before it shipped this plugin, the open tabs, where each project returns to, the fold and the setting `leaveButton`, moved into it at the first launch of that release, and `is:working` became its field.
