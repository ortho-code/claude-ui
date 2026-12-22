# claude-ui/set-aside

A plugin the app ships: a session put away until a day or whenever, its bookmark on its row and its tab, what it needed you for held back meanwhile, and a reminder when its day comes.

Set aside exists to take a session off your mind, so everything it adds says what settles it: a prompt you type there takes the mark off, finishing the session takes it off, and its day coming takes it off and brings the session back as needing you.

`plugins` in the app's `settings.json` switches it off by its name, `claude-ui/set-aside`; its marks stay kept for when it is switched on again, and while it is off, what they held back shows again.

## What it adds

- **Set aside…** in a session's menu, in the bar of selecting several, and on a close's toast: a dialog of when to come back, as the options' choices name it, **Pick a date…** with a calendar and a time, and, while the notes plugin is in force, a line of where the session stands, which is its note.
  Setting a session aside again replaces its mark.
- **What happens to its tab**, as the option `running` says: its claude asked to leave and its tab closed, by default; its claude asked to leave and the tab kept; or nothing.
  One toast says what was set aside, and its Undo puts the marks, the note and the closed tabs back.
- **The bookmark**, on a session's row and its tab, saying until when on hover, in the row's tooltip, in the header of the session's menu, and as a line among its states.
  A section of a view leaves it out with `claude-ui/set-aside/set-aside` in its `hides`.
- **Clear set aside** in a session's menu, and on a close's toast for the closed sessions that are set aside.
- **What it needed you for, held back**: its needs-you reasons from before it was set aside read as read, so it asks for you nowhere until its day or until news comes; with the option `news` at `wait`, what comes after it is held back too.
- **The reminder**, a needs-you type of its own, `claude-ui/set-aside/reminder` in the category `reminders`: its day coming marks it, where the session needs you for nothing else yet, and unreads it otherwise.
  It can be switched off as any needs-you type is, and then a day coming takes the mark off, the bookmark and the hold together, and marks nothing.
- **`is:claude-ui/set-aside/set-aside`**, the sessions set aside, as a pill, **Set aside**; **`claude-ui/set-aside/due:`**, when each comes back, compared as any moment is; and the sort **`claude-ui/set-aside/due`**, the soonest to come back first, then the newest reason.

## Options

| Option | Default | What it says |
|---|---|---|
| `running` | `stop-close` | What setting aside a running session does to its claude and its tab: `stop-close`, `stop` or `keep`. |
| `news` | `show` | Whether what a session needs you for after it was set aside shows at once, `show`, or waits for its day, `wait`. |
| `choices` | `["tomorrow", "in 1w", "whenever"]` | The dialog's choices: `tomorrow`, `in <n><m, h, d or w>`, a weekday such as `next monday`, each naming a day with a time of day `HH:MM` or not, and `whenever`. |
| `time` | `09:00` | The time of day of a choice that gives none. |

A list of choices with one that does not read, or a time that is not `HH:MM`, is said under the window, the choices first, and its default is used; a value of the wrong kind, such as a choice list given as one text, is left out before the plugin sees it, and only the app's log says so.

## How it works

Its window code loads as the window starts (`"start": true` in its manifest), since the bookmark, the hold and a day's coming would otherwise wait for something to load it.
A mark is kept beside its session by the app, as `{ "due": <moment or null>, "at": <moment>, "holds": <moment or true> }` ([Data per session](../../../../docs/plugins.md#data-per-session)), so it goes when the session is deleted and stays while the plugin is switched off.
The manifest's `holds` points at `/holds`, which the app reads to hold back the session's reasons from the window's first draw; its fields read `/due`, and its sort orders by that field.
Its window code looks for the soonest day to come, and again at least once an hour, so a day a sleeping machine slept through is found within the hour of waking.
The sessions the app set aside itself before it shipped this plugin, its settings of set aside, and the names a view, a filter or `strength` gave them, moved into it at the first launch of that release.
