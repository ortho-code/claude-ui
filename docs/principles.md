# Principles

What claude-ui holds to, and what a change to it is checked against.
Where a feature and a principle disagree, the feature changes, or the principle is rewritten on purpose with its reason; neither is left to drift.
The last section lists where the app falls short of them today.

## The app is the sessions, the agent's terminal and the handles

The app's own part is three things ([decided 2026-12-17](decisions/0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md)):

- **The sessions**: reading an agent's sessions from its own store, starting, resuming, stopping and deleting them, and what the agent says of each, its transcript and its status from its hooks, such as busy, waiting, ready or working in the background.
- **The agent's terminal**: the agent's real CLI, running in a terminal for a session.
- **The handles**: what everything else is built on, the plugin API and its loading, the layout and its panels, the config folder and the settings, the openers, the query and the fields it reads, and the window's boundary, which never navigates and lets only web addresses leave, to the browser.

Everything else is a plugin: every way of drawing, organising, marking and acting on sessions, the session list and the tabs among them.
The app ships the plugins most users want, written against what any plugin is handed, so each can be switched off, copied, or replaced by one that does something else entirely, as the Editor and the Explorer already are.
What belongs to one tool, service or team habit, such as an issue tracker, a review queue or a team's conventions, is a plugin a user adds, and the app does not ship it.
Claude Code is the only agent today: these principles speak of an agent, and the code stays Claude Code's until a second one is real.

## The agent is the source of truth

The app runs the agent's real CLI and reads what the agent writes; it does not imitate the agent, and it keeps no second copy of what the agent keeps.

- The app never writes a session or a transcript in the agent's store, `~/.claude` for Claude Code: it reads them, and the one change it makes is deleting a session, which you press, and which moves its files to the system's trash.
  Beyond the sessions, it only creates `~/.claude/projects` when that is missing, and removes the status hooks an older version of the app put in `~/.claude/settings.json`.
- Where the agent has a way to do something, the app uses that way: a session it starts gets its id with `--session-id` and its name with `--name`, Claude Code's own flags for them, and the status hooks come in through `--settings`, never added to Claude Code's own settings file.
- What the agent keeps nothing for, the app and its plugins keep in files of their own: pins, groups, notes, and the marks that say a session needs you or is set aside.
  These add to the agent; none of them replaces or shadows something the agent already has.
- When the agent gains its own way to do something the app or a plugin does itself, they move to it.

## Everything is named by its full name

What a plugin adds is named by the plugin's full name and the thing's own id, `<vendor>/<name>/<id>`, everywhere it is named: in a query, a view, a layout, the settings and another plugin's code ([decided 2026-12-17](decisions/0370-everything-a-plugin-adds-is-named-by-its-full-name.md)).
So a name means the same thing whatever else is installed, and two plugins can never take one name from each other.
The app's own words, those of the sessions, the agent and the handles, are the only names without a vendor.
A long name is the price of that, and completion where you type it pays it back, rather than a short form that holds only while it happens to be unique.

## Plugins stand apart where they can

A plugin is best when it needs the app alone: where two work together, they meet through what the app offers every plugin, such as its openers, so either can be switched off or replaced by one of your own and the other goes on ([decided 2026-12-10](decisions/0356-plugins-stand-apart-where-they-can.md)).

- Where two plugins belong together and nothing the app offers fits, one may offer an API of its own that the other requires; that is the exception, chosen, not the way two plugins meet by default.
- The app and the plugin kit hold what more than one plugin needs, or what any plugin could use; something only one plugin needs stays in that plugin.
- A plugin's checks stand apart as it does, with a stand-in where another plugin would be.

## You can shape it

Anything a user may want otherwise is a setting, an option or a panel type of their own, with a default, rather than an answer fixed in the app.

- The layout is a file of yours, and so are the settings, which you edit by hand or in Settings.
- A plugin is a folder you write or copy from anyone ([Plugins](plugins.md)): it adds panel types, which a script fills with a list the app draws in its own look or with text shown as a `command` panel's output is, or which the plugin's own code draws with the app's components and in its look.
- The built-in panels, the session list and the terminal area, are placed and sized by the layout, and a few settings shape what they do.
- Something the app ships that a user could have written is written the way a user's would be, so it can be switched off, copied or replaced.

## The app observes; you decide

What the app shows about a session is what it and its plugins can read or ask: the agent's status from its hooks, and a plugin's links from what it reads: the app hands it a session's transcript records and the links a panel row held the session to, and the shipped plugins' links come from those, with what each plugin's own source says of them.

- Where something cannot be known reliably, the app says so or shows nothing, rather than a guess: in a folder several sessions share, git knows that a file changed, not which session changed it.
- Finishing, setting aside, grouping and naming are yours: the app can offer them at the moment they are cheap, but never does them on a timer or in a sweep.

## One implementation, one behaviour

Anything that exists on more than one surface is one piece of code with parameters for the real differences, never copies kept in step by hand.
Where the same question is answered on more than one surface, such as what order things are in or what a control does, the answer is the same everywhere, unless a difference was decided and is written down beside the code ([UI conventions](architecture/ui-conventions.md#ui-conventions)).

## No workflow is imposed

The app offers ways of working and prescribes none.

- Sessions run where you start them: side by side in the project's own folder, or in a worktree of their own when you ask for one; the app never makes a worktree per session.
- Nothing assumes a process, such as one story per session, or research, then a plan, then an implementation: a habit like that is yours to build from groups, panel types and settings.

## What is yours stays yours

- The config folder is yours: the app writes only `settings.json`, at the moments [the config folder](guide/layout.md#the-config-folder) lists, and the `.local.json` files beside your own; it never writes your layout or any other file there.
- A plugin runs as you, its scripts and main code on the app's Node and its window code in the window, so read it before you add it: what a panel's script prints is something the app shows, and acting on it, such as opening a link or starting a session, is something you press, but a plugin's own code can act by itself.
- The log records what the app did, not your prompts or conversations, apart from the last few lines a session printed when it failed to start.
- The usage record notes when sessions were finished, set aside or kept, and what marked a session as needing you, as moments, session ids, types and counts, and stays on this machine.
- What the app read from each transcript is kept in its cache folder, so a launch need not read again a transcript that did not change; it is rebuilt from the transcripts, and deleting it loses nothing ([decided 2026-12-03](decisions/0309-what-each-transcript-says-is-kept-across-restarts.md)).

## Failures show

Something that fails says so where it failed, and why, rather than showing nothing, or something empty that looks like an answer.

- A panel whose run fails keeps the list it had under a line saying why, and never shows an empty one.
- A mistake in the layout is named in the panel or group it concerns, and one in the settings under its field in Settings; a file that does not parse is named with the parser's error, and the last one that did stays in use.
- A session whose folder is gone says so, and refuses to start somewhere nobody chose.

## Where the app falls short today

- Most of what is not the sessions, the agent's terminal or the handles is still the app's own rather than a plugin it ships: the session list and its views, the tabs, the history, needs-you and the dot, finishing, setting aside, pins, notes, groups and parent sessions; each moves once a plugin can do what it does.
- A plugin cannot yet mark a row beyond its kinds' marks, or keep data per session: what the app hands its code offers neither, though it can add items to a session's menu.
- What plugins added before names were full is still named bare: a kind and its fields, a needs-you type and category, and a row's mark ids, such as `has:pr` and `pr.approved`; views and panel types already carry their full names.
- The built-in panels take few options of their own, the session list's `views` alone: otherwise only the layout and a few settings shape them.
- Which reasons can mark a session as needing you is the app's and its plugins': `needsYou` in your settings switches off or changes any of them, a plugin's type's query included, but a reason of your own outside a plugin cannot be added yet; and the app's own reasons, claude asking or being ready and the two reminders, are marked by the app itself, not by a plugin's link, so they stay the app's, and claude asking or being ready always shows on its dot.
- The app keeps one view of its own, Everything, so a session list always has one to show; the others it ships are a plugin's.
