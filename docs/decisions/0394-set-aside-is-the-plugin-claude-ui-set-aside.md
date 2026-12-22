# Set aside is the plugin `claude-ui/set-aside`

- **Date:** 2026-12-22
- **Area:** [Plugins the app ships](../guide/shipped-plugins.md)
- **Replaces in part** [0140](0140-a-set-aside-session-has-a-mark-of-its-own.md): the bookmark is the set-aside plugin's mark, kept in its part beside the session rather than in `meta.json`.
- **Replaces in part** [0166](0166-a-close-offers-finished-and-set-aside.md): a close's toast offers Set aside… as the set-aside plugin's item for several sessions, not as the app's own.
- **Replaces in part** [0172](0172-where-a-set-aside-session-stands-is-its-note.md): the plugin's dialog reads and writes the note through what the notes plugin offers it as a plugin it recommends.
- **Replaces in part** [0212](0212-setting-a-running-session-aside-stops-it.md): what setting a running session aside does is the plugin's option `running`, done through the app's stop of a plugin's; a close's toast no longer says until when, and its Clear set aside is the plugin's item.
- **Replaces in part** [0215](0215-news-while-set-aside-can-wait-for-its-day.md): news while set aside is the plugin's option `news`, which sets how far its hold reaches.
- **Replaces in part** [0231](0231-setting-aside-again-settles-the-old-reminder.md): the plugin settles the old reminder, recorded as settled by `claude-ui/set-aside`.
- **Replaces in part** [0391](0391-a-plugin-marks-needs-you-itself-and-holds-it-back.md): the app keeps no set-aside mark of its own to read as a hold; set aside's hold is its plugin's `holds`.
- **Replaces in part** [0393](0393-a-plugin-acts-on-several-sessions-and-stops-them.md): setting aside stops sessions through `app.sessions.stop` as any plugin does, the app having no set aside of its own.

## Decision

Setting a session aside is the plugin `claude-ui/set-aside`, which the app ships, switched off by its name in `plugins`: its window code keeps a part beside each session it sets aside, `{ "due", "at", "holds" }`, draws the bookmark through `app.marks`, adds Set aside… to the menu's `organise` place, the bar of selecting several and a close's toast, and Clear set aside to the menu and a close's toast, through `app.actions`, opens its dialog on `look`, marks its own needs-you type, `claude-ui/set-aside/reminder` in the app's category `reminders`, when a day comes, hears a prompt and a finish to take the mark off, and stops a running session's claude through `app.sessions.stop` as its option `running` says.
Its manifest declares the field `set-aside`, which gives `is:claude-ui/set-aside/set-aside` and the Set aside pill, the moment field `due`, which gives `claude-ui/set-aside/due:`, the sort `claude-ui/set-aside/due`, and its hold at `/holds`, which the app reads to hold back the session's reasons from the window's first draw.
The settings `setAsideRunning`, `setAsideNews`, `setAside` and `setAsideTime` are its options `running`, `news`, `choices` and `time`, in Settings › Plugins.
The app keeps only what any plugin is handed: a plugin's hold and its own needs-you types ([0391](0391-a-plugin-marks-needs-you-itself-and-holds-it-back.md)), a prompt and a finish heard ([0390](0390-a-plugin-hears-a-prompt-and-a-finish-and-recommends-another.md)), moment fields and sorts ([0392](0392-a-plugin-declares-a-sort-and-a-moment-field.md)), actions on several sessions and stopping them ([0393](0393-a-plugin-acts-on-several-sessions-and-stops-them.md)), and options in Settings and in window code ([0389](0389-settings-draws-a-plugins-options-and-its-window-code-reads-them.md)); `strength` puts a session any plugin holds last, and a kind's first look marks such a session, where both read the app's set-aside mark before.

What the app kept of set aside moves once at the first launch:
- The marks in `meta.json`, `setAside` and the older `later` and `pausedSessions`, into the plugin's parts, each holding back what came before it was set aside, which the plugin widens to every reason where `news` says to wait; `meta.json` keeps them as they were, never written again, so a build from before finds them, and a plugin with parts already is left as it is, which the log says.
- The four settings into the plugin's options, each where the options do not give it already, and then out of `settings.json`.
- `is:set-aside`, `due:`, the sort `due`, the mark `set-aside` in a section's `hides`, Set aside… and Clear set aside in `sessionActions`, and the type `app.reminder` in `needsYou`, `looks` and `strength`, renamed to the plugin's full names where `settings.json` names them and in the filter you left typed; a view file of yours naming a bare name is a problem that names the full one.
- A stored reason of `app.reminder` reads as the plugin's `claude-ui/set-aside/reminder`.

What a user sees change: a choice in Settings › Plugins shows its raw value, such as `stop-close`; a list of choices with one that does not read, or a time that is not `HH:MM`, is said under the window, its default used, where Settings refused to save it; the reminder's line says "A set-aside date came" and its moment; a close's toast no longer says until when the sessions it set aside come back; the Set aside pill sits under Marks among the plugins' pills; the bookmark sits among the plugins' marks on the line under a session's title, before the worktree mark and the clock, as an icon rather than a pill.
A list panel's sessions file keeps `setAside`, read from the plugin's part while it is in force, until the list contract's next version.

## Why

Finishing changed what every surface does with a session, its menu, its row's buttons, the list's shape and the tabs at claude's exit, so it stayed the app's ([0387](0387-finishing-stays-the-apps-own.md)); setting aside changes nothing on a surface beyond adding its own mark, lines and items.
Its two reaches into the app are not set aside under another name: holding back a session's reasons is needs-you's question, which Mark as read answers too, and its tab acts are the Stop and Stop and close a tab has; each became a handle any plugin can use, so the bookmark, the day, the reminder, the dialog and the options all live in the plugin.
Set aside then stands for its user as any plugin does: switched off, or replaced by one of their own built on the same handles.

## Turned down

- Keeping set aside the app's own, as finishing is: it would be the one feature the handles could hold that no one could switch off or replace, and the app's hottest path, the dots and their counts, would keep reading a feature's data rather than a plugin's hold.
- The app's needs-you holding a stand-in for the plugin's marks until needs-you is a plugin: the core would name a plugin it ships where every dot is drawn.
- Moving set aside after needs-you becomes a plugin: the larger move first, for nothing set aside gains.
- Dropping the sessions file's `setAside` now: a list panel's script would break without a new version of the list contract to say so.
