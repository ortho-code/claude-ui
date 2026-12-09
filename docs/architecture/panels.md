# Panels

## Panels

A layout file arranges the whole window: rows and columns of panel groups, with the sidebar and the terminal area as two of the panels.
Per-project and named layouts are the next steps of the same design, and the file's shape leaves room for them.

### The layout file

The file is ONE TREE, and the app's own surfaces are nodes in it: `{ "version": 2, "root": … }`, where every node has an `id` and exactly one of `rows`, `columns` or `panels`.
A node with `rows` or `columns` is a split; a node with `panels` is a **panel group**, which shows one panel at a time.
"Panel group" is the layout's word, and a plain "group" stays the session list's (see UI conventions); the two are unrelated.
The first shape of the file, one panel beside the terminal, never shipped, so version 1 is refused with a notice rather than converted.

A panel is an ENTRY in a group, not a file of its own: `{ "id": "status", "type": "command", "options": { "command": "git status --short" } }`.
**The layout reads the layout, and a panel reads its own options.**
`id`, `type`, `title`, `hidden` and `icon` are the layout's, and it checks them; `options` is the type's, handed over whole and read by nothing else (see A type owns its options).
An unknown key is named by the side that owns it — the layout for the entry (`"tilte"`), the type inside `options` (`"comand"`) ([decided 2026-09-24](../decisions/0018-layout-entry-options-nested.md)).
Every id, of a node or an entry, is a slug the user writes (lowercase letters, digits, hyphens and underscores) and unique across the whole file, because ids are what the window's state keys on: dragged sizes, folds, the panel picked in a group.
The app assigns nothing, because it writes nothing.

The tree is hand-built from flex containers rather than taken from a docking library.
What it needs — splits, dividers, a rail, folding — is small and already in the app's own vocabulary; what a library is for, dragging panels between groups and floating them, is deliberately not wanted, since the file is the editor.
The file stays engine-agnostic, so a library could replace the renderer later without a layout changing.

**Every mistake in the file is named, in the place of the thing that is wrong, and nothing is dropped or guessed.**
This is the opposite of meta's rule, and for the opposite reason: meta drops what it does not understand because the app wrote that file and a past version's field is noise, while this file was written by a person, so what the app does not understand has to be said back to them or they go looking for the bug somewhere else.
A node whose own fields are wrong — none or several of `rows`, `columns` and `panels`, an empty list, a size it cannot read, a field it does not know — becomes a degraded group in its place, listing every problem rather than the first.
An entry's problems show in its slot, and a mistake that is no reason to refuse a panel, such as an icon the app does not have, is a note under the group instead.
A key the layout does not know on an entry is refused with a sentence saying a type's own settings go under `options`, worded without knowing any type's options — which is also the whole notice for a file from before they were nested.
A file that cannot be read as a layout at all — not an object, another version, no root — keeps the default window and adds one degraded group beside it saying why, so the window stays usable while the file is fixed.
A file that does not parse keeps the last good layout up and toasts the file, what is wrong and its line and column until a read succeeds.
The validator (`src/renderer/panels/layout.ts`) is pure and tested per rule, including every refusal, so a validator that accepts everything fails its tests.

**The default layout lives in code, never on disk**: the sidebar at 320px beside the terminal area, and the Editor after it, which takes no room until a file opens in it.
It is what a missing file means, and what an unparsable one means before any good read, so there is always a way back to a window that works — a file could be moved, deleted or renamed, and the default cannot be.
It goes through the same validator as any file, and a test pins that it resolves without a word said.

### The app's own surfaces are panels

Two built-in types exist: `sessions`, the whole sidebar (switcher, actions, filter, list), and `claude`, the terminal area (tab bar and terminals).
Each is ONE element for the run, moved into the group that places it and parked in a hidden holder if the layout lets go of it — never rebuilt and never disposed, so a layout change keeps every running session and its xterm exactly as they were.
A change that remounts its entry, a new id or an option, puts that same element back, so a built-in needs no hook of its own for its options: its mount is handed the entry as it now is.
Each is a type of its own, in a folder of its own with its stylesheets: the terminal area in `src/renderer/panels/types/claude/` (the tabs' terminals, the pane, the tab bar, the history and the attention toasts), and the sidebar in `src/renderer/panels/types/sessions/` (the switcher, the filter, the list, and the part of the stored view that is the sidebar's).
Each builds its markup when its modules load rather than on its first mount, because its surfaces read their elements as they load; the tree mounts both as it first draws, so nothing would change if it waited.
Each part builds its own as its module loads, through `fromMarkup` and `byId` (`dom.ts`) — in the sidebar the switcher, the filter and the list, in the terminal area the tab bar, the terminals and the pane — and the type's `index.ts` puts them together, the sidebar's with the header's two buttons that are the type's own, so no part reads an element it did not build, and the imports run one way, from the whole to its parts.
The sidebar's list is itself several modules, each with its stylesheet, over one that holds what is on screen by key (`drawn.ts`), its rows' part an object per list (`DrawnRows`) so more than one list of rows can be drawn: the draw and its watchers (`list.ts`), the sections and their headings (`headings.ts`), the rows (`rows.ts`), the flat sections Recent and the views with sections draw (`flat.ts`), the new-session button a project's heading and a group's both carry (`controls.ts`), the menus and the writes they make (`actions.ts`), the folds and collapse-all (`folding.ts`), bringing something into view (`reveal.ts`), and the full read from main (`read.ts`).
None of them imports the draw, which is what lets a menu sit apart from it: every fold is a write of the store's `folds`, which the list's own watcher draws in place (`foldsFollow`), so a reveal, collapse-all or a new group's jump only writes and then measures, where each used to draw the whole list itself.
What is about the whole area is the whole's: the history's Ctrl+Shift+↑ and ↓ are caught in `claude/index.ts`, which knows where the terminal area ends, and the pane does the stepping (`stepHistory`).
Both are made by one factory (`builtinType`, in `panels/types/builtin.ts`), so the re-attaching mount is written once rather than in each: it puts the element back, and hands the new host the type's rail status as it is now (`railStatus`), since a remount is a new host; after that, a watcher of the type's own hands its host every change.
Its being a singleton is said there, where the type is, rather than special-cased in the tree, which drives a built-in exactly as it drives any panel.
These two are the only singletons, for the reason above: what runs in them has to outlive any layout.
Every other type, `command`, `terminal`, `explorer` and `session-view` among them and any built-in added from here on, is an ordinary one: an instance per entry, built by its `mount`, its store watchers, if it has any, taken there and dropped in `unmount` (`store.watch` answers the unsubscribe), and its asks made through the host its mount was handed rather than `hostOf`.
The two ask each other through the host every panel is given (`Asks`, in `panels/contract.ts`, the contract every type is written against), the same route a list panel's row takes to open or start a session: the terminal area answers opening a session or just its tab, starting, forking, stopping and closing sessions, and showing a project's tabs; the session list answers selecting a project and bringing a session, a project or a group into view.
Each type's answers are one object in its `asks.ts`, which `renderer.ts` hands the tree, and every panel's host carries them as they are, so an ask is the answer itself rather than a hop through the tree; a surface never imports the other type's modules: what they share is the store and these asks.
An ask names a session by its id or a project by its folder, never a tab by its token, which is the terminal area's own; a built-in reaches its host outside a mount by `hostOf`, and none can ask before the tree has placed both, which it does as it first draws.
What is left in `renderer.ts` is the start-up: the order the watchers are registered in, the store telling them in that order, the bridge's events into the store, the tree, and the order the window comes back in.
Each built-in registers its own watchers (`panels/types/*/watch.ts`), its rules, which set state as they are told, apart from its repaints, and `renderer.ts` places the blocks: both types' rules before any repaint, since no order across the two types matters (measured in 08a6ac4); the list's watchers name each slice once, beside it (`watchList`).
The terminal area's part of what main sends is a handler `renderer.ts`'s one subscription per event calls first, so a cleared session's successor is the tab's before its status is set.

Both must be placed exactly once, and the rule is the validator's rather than the DOM's: **no layout file can produce a window without the terminal.**
One left out is added — `sessions` as the root's first column, `claude` as its last, wrapping a root that is not columns — with a note saying so; a second copy stands in its place saying where the first one is; `hidden` on one is ignored, with a note.
An entry for one that has a problem does not count as placed, so a working one is added and the broken entry stays where it was, saying why.

Both are BARE: each carries its own top bar, so it gets no header of the tree's.
The tab bar is not a panel of its own but the terminal area's own strip.
The sidebar's width from before it was a node is adopted once into the tree's state, so an existing install keeps its sidebar.

### Sizes

A node's `size` is a SHARE of its parent (a number) or PIXELS (`"320px"`).
A pixel node keeps its size when the window resizes, and the shares divide what the pixel nodes leave: the unsized children share what the shares leave of 1 equally, and shares on every child are plain proportions.
When the shares leave nothing, each unsized child is weighted as their average, with a note — a built-in the validator adds lands here, and a terminal squeezed down to its `min` would be no window at all.
In a narrow window a pixel node gives way once the others are down to their `min`, rather than the window's edge being cut off.

A share is a flex weight, and a size dragged to is kept PER NODE IN ITS OWN UNIT, over the file's: a pixel node's as pixels, a share's — or a node's without a size — as a share, so a share keeps scaling when the window resizes, the fold edges (`foldEdge`), which read pixels against flexible, never move, and keeping one for good is copying the field into the file ([decided 2026-10-07](../decisions/0053-dragged-sizes-kept-per-node.md)).
A drag writes the two nodes beside the divider when that alone puts every flexible child where the drag left it, and every flexible child on show when it does not, which is when a share given to a node without one would change what its unsized siblings get; a lone flexible child takes what is left and is never written (`sizesAfterDrag`).
Each written share is the child's weight per px of the room it shared before the drag times what it measures now, so the sum holds and a sibling the drag did not touch keeps its place; a sweep over every mix of sizes, both dividers and widths up to 3,440 px checks every drag is reproduced within half a pixel, and shares are written to four places, which stays within that.
Kept per node, a size survives a sibling the file adds or removes, which takes what the file gives it; the one case that would go wrong — shares written for nodes without one, then a sibling added without one, which would find no share left — is guarded: the app's sizes never make your layout wrong, so where they would raise the note the file alone does not, that split shows the file's sizes, and the log says so (`withOverrides`).
The arithmetic lives in `src/renderer/panels/sizes.ts`, pure and tested; `split.ts`, which draws a split and its dividers, only measures and applies.

### Dividers and folding

A divider sits between every two neighbours and is always drawn, as a hairline: two panels on the same background otherwise read as one.
It can be dragged only when both neighbours are `resizable` and neither is folded, and one that cannot says why on hover (`Fixed size: side has "resizable": false`, `Unfold drawer to resize`), so it does not read as broken.

A `collapsible` group folds from a chevron on a divider, and a group with a rail from its rail too (see Several panels in a group; [decided 2026-09-23](../decisions/0012-fold-chevron-on-divider.md)).
The chevron points the way the group moves, and stays on the same divider when the group is folded, turned round: fold and unfold happen at one spot.
It is FAINT until the pointer is on its divider and full then.
It is a thin tab centred on the divider's line, 11px across, so it overhangs each neighbour by 3px, inside their padding, and never covers a header's text.
The tab bar folds from the same chevron, on a line under it ([§ UI conventions](ui-conventions.md#ui-conventions)), so how it looks is one helper and one stylesheet (`fold-chevron.ts`, `fold-chevron.css`), and where it sits across its line, and when that line counts as pointed at, are each surface's.

Which divider carries it, and which way it points, follows where the space goes.
A folded group's room goes to its siblings without a pixel size, so a group in the middle of a split whose flexible siblings are all before it slides toward the END as they grow — and a chevron on its far side pointing back toward the start said the opposite of what happened, which is how the rule was found.
So the first child folds to the start and the last to the end, each having one divider, and a middle child folds away from where its space goes, with its chevron on the divider on the other side.
Two chevrons share a divider only for two foldable groups that are a split's only children, and they then sit one after the other along the line, each pointing into its own group.
Hovering a chevron outlines the group it acts on, which is what tells two apart ([decided 2026-09-23](../decisions/0015-shared-divider-chevrons-in-a-row.md)).
The edge is worked out from the file's sizes rather than from which siblings happen to be folded, so a chevron never moves when a neighbour folds (`foldEdge` in layout.ts, tested).

A folded group is its rail, 28px along its parent's axis.
Its size is its own, kept per node, so it unfolds to the size it had with nothing to take beforehand.
`folded: true` on a group that may fold starts it folded, until it is unfolded; on one that may not, it is a note saying to add `collapsible`.
Only panel groups fold; `collapsible` and `folded` on rows or columns are named as not honoured yet.

A group whose every panel is `hidden`, or says it has nothing to show (`PanelHost.setVacant`), takes no room in its split: no rail, no divider, and the split's other children share the space, as does a split of nothing but such groups (`isEmpty` in layout.ts, tested).
Its size stays kept, so it comes back at the size it had once a panel in it has something to show again.
A panel whose whole group takes no room is told it is hidden, as one behind another is, and still hears context changes, session changes and rechecks, and answers the asks it is made, which is how it comes back.
Vacancy is the group's, not each panel's: a group with one vacant panel and one that is not stays, and shows the vacant one empty when it is the one picked.
A vacant panel filling the window gives the layout back, and does not fill it again on its own once it has something to show.

### Several panels in a group

A group with several panels shows one, and switches from a RAIL of icons on the edge it folds toward — the edge a folded group's rail sits on, so the rail stays where it is when the rest folds away.
With the rail, the terminal area keeps its own tab bar and gets no header ([decided 2026-09-23](../decisions/0014-rail-over-tab-strip.md)).

Each type declares an icon, and an entry can pick another with `icon`, by name from a fixed set; the tooltip is the panel's title.
A dot on an icon reports a panel that is not on show: a command whose run failed, or a session waiting for you behind `claude` or anywhere behind `sessions`.
The dot is the status dot the rest of the app uses (`.nudge`), with one state of its own for a failed run; a session's state shows there as a plain dot of its look's colour ([§ Status cues](status-cues.md#status-cues)).
Clicking an icon shows that panel and unfolds the group, and clicking the shown panel's own icon folds the group, as VS Code's activity bar does, so a panel is put away from the icon that brought it out.
The icon and the chevron call the one fold (`toggleFold`), so they cannot fold a group two ways, and the icon's tooltip and its `aria-label`, one string, say it folds ([decided 2026-09-28](../decisions/0024-shown-icon-folds-group.md)).
In a group that cannot fold the shown icon still does nothing, and has neither a pointer nor a hover to suggest otherwise.
A panel's own marks — the busy mark, the run's last word, how long ago what it shows came from a run, its button — sit in a header over it, unless its type is bare.
The time is the panel's to say (`PanelHost.setRefreshed`), since only the type knows which run what it shows came from: a list's last good run, with a later failed run's time beside it, and a command's last run, whose output is on show however it ended, and none while it shows why it cannot run or that it has nowhere to ([decided 2026-11-14](../decisions/0224-a-panels-header-says-when-it-last-refreshed.md)).
The tree draws it on the clock every "x ago" ages on (`moments.ts`), and gives its moment to Refresh's tooltip too, so a header too narrow for it and the whole title drops it (`fitHeader` in `headers.ts`, on a `ResizeObserver`, since CSS cannot tell a title that is cut) and the moment stays one point away.
A panel can put tabs in that header in place of its title (`PanelHost.setTabs`, § The `terminal` type).
The note line under a group holds what the tree finds in the layout file and the app's own file about the group and every panel in it that is not hidden, and what a panel reports itself (`PanelHost.setNotes`: its folder's, its list's, its control file's notes, and a built-in's option problems, and the sessions panel's ids in `views` that no view has) and a `view` its list does not offer only while that panel is on show, since they are about it; many of them scroll within at most 40% of the group, so the panel's content stays in view under its header (decided 2026-11-25, after a hidden panel's notes, nine of them, covered the panel on show).

The fold control and the switcher each live in one function, `foldControls` in `split.ts` and `switcher` in `tree.ts`, so trying one of the other variants from the mock — a header button, a tab strip — is a local change there, and none of it is in the file format.

### Full screen

Any panel the layout accepts fills the window from a button the tree makes for it, and the same button brings the layout back ([decided 2026-11-08](../decisions/0194-panel-full-screen.md)); an entry the layout refuses is drawn as its problems, with no button.
It sits in the header the tree draws, and a bare panel places it in its own bar (`PanelHost.fullScreenButton`): the sidebar at the end of its header, after + New, the terminal area at the end of its tab bar.
The view menu and collapse-all sit on the row under the sidebar's header, and the filter's toggle at the end of the query's row under that, rather than in the header: they are the list's, and the header keeps its room for the switcher.
Which panel fills the window is the tree's own state (`fullScreen` in `tree.ts`), applied by every render, since a render rebuilds every split and header and would drop anything set on them by hand.
Each split on the way to that panel shows only the child holding it; the siblings and the dividers stay placed and hidden, as a folded group's content does, so every panel keeps its DOM and its process, and a terminal refits on the way back as it does after an unfold.
Only that panel is on show, so every other one is told it is hidden, and its group draws no rail, so nothing switches or folds until the layout is back.
Nothing of it is written: the sizes, folds and picks in the app's file stay as they were, and full screen is off at every launch, since a window that opens on one panel with the rest hidden and nothing saying why is the confusing case.
A panel the layout lets go of, hides or refuses ends full screen, and so does one that says it has nothing to show (§ Dividers and folding); one that says itself it cannot run stays full screen, showing why.
Bringing a panel into view (`PanelHost.bringIntoView`) is the tree's one answer to "show this panel": the layout back when another panel fills the window, the panel's group unfolded, and the panel shown in its group, the fold and the pick kept as a rail click keeps them.
Opening a session, from a row, a panel, a menu or a toast, brings the terminal area into view first, so its tab is on screen; a toast floats over the whole window, so it asks for that itself.
Inside a full-screen terminal area, switching tabs keeps it full screen, and the session list keeps in step behind it, as it does behind a folded sidebar; a press that asks to see the list, such as Show in list or a project's name in the tab bar, brings the layout back ([decided 2026-11-08](../decisions/0199-show-in-list-leaves-full-screen.md); [§ A session's menu holds everything about it](claude.md#a-sessions-menu-holds-everything-about-it)).
A panel can fill the window from a button of its own too (`PanelHost.setFullScreen`), and is told whenever it starts or stops filling it, whatever did it (`MountedPanel.fullScreenChanged`), after the render that did it.
The terminal area does so for its drawer ([decided 2026-12-03](../decisions/0307-the-drawer-fills-the-window-as-a-panel-does.md)): a Full screen button of the drawer's own, in the head of the history or the Editor while either is in the drawer (`drawerFullScreenButton`), puts the terminal area full screen and the drawer over all of it, measured out to the terminal area's edges over its tab bar and the history's bar (`fitOverCover` in `claude/drawer.ts`), without the scrim; the drawer closing, the same button, or the terminal area leaving full screen ends it, and a terminal area that filled the window before the press is left filling it.

### A layout change keeps panels running

The tree is rebuilt on every layout change, fold and panel switch, but a panel never is: mounted panels are kept by entry key and moved into their new place.
A panel is mounted afresh only when its type or its `options` change (`mountSignature`, tested), so a new title, icon or position moves a running command or shell rather than restarting it, and a save that adds a panel restarts nothing else.
The signature is whatever sits under `options`, with its keys sorted, so it knows no type's options and reordering them restarts nothing.
Moving an element resets its scroll offsets and drops its focus, so a rebuild carries both across.

A panel behind another in its group, or in a folded group, keeps its DOM and its process: hiding stops nothing, and only removal from the file does.
A context change runs a hidden panel that has run before, as it runs a shown one, and runs nothing where the run would go where the last one went (`RunGate`, tested); one that has not run yet runs when first shown ([decided 2026-10-30](../decisions/0148-context-change-runs-hidden-panels.md)).
The count follows once the switch's run ends with a list; while it goes, or when it fails, the last list's count stays, as it does on show.
One with an `interval` runs on it while hidden all the same (§ The `command` type).
A `terminal` keeps its shells, and each refits from its own `ResizeObserver` once it has a size again.

At start-up the default layout is drawn before the first paint, the file is read before a single row is drawn — so the sidebar and terminal area are moved into the tree while they are still empty — and panels are shown only once the tabs are restored, so a panel's first run is in the restored tab's folder.

### A type owns its options

A panel type is a module under `src/renderer/panels/types/`, and it declares its options in one place: name, kind (`text`, `path`, `duration`, `choice` or `list`), for a `path` what it resolves against and what it must point at, for a `duration` the shortest and longest it may be, for a `choice` the values it may be, for a `list` the fields of its items, if they are objects, and which groups of options are exactly-one-of.
The layout sees only what it needs to draw and place an entry: the default icon, a default title from the options where they give one, whether the type is bare, and whether it is a built-in the layout must place once.

**The type checks its own options**, with one checker every type shares, and a plugin's options too (`src/shared/options.ts`; what a path points at in `panels/options.ts`), driven by that declaration: a key it does not know, a missing or doubled exactly-one-of, a value that is not a string or is empty, and what a path points at — the last asked of the main process, which has the filesystem ([decided 2026-09-24](../decisions/0020-type-checks-its-own-options.md)).
A `list` is checked by the same function, item by item and field by field, each under its whole path (`actions[0].button`), so an item's field is held to exactly what an option of its kind is held to, and every item's mistakes are named, not only the first.
It checks when it is mounted, so a panel behind another already wears `alert` on its rail; before every run or shell start, since a script can go missing between runs; and whenever the config folder changes, which is how a script gaining its executable bit clears without a restart.
It says what it found through its HOST, the tree's side of a conversation that already carried the busy mark, the run's last word and the rail dot: "cannot run, because …" is drawn with the same problem list the layout's own refusals use, with `alert` on the rail icon, and a note goes on the group's note line.
`alert` is "will not start as its options stand"; the red dot is still "a run failed".
A built-in reports what it does not understand as notes, never as problems, because no file may produce a window without the sidebar or the terminal.

The type also owns its panel's body and its run; the tree (`tree.ts`) draws only what is around it — the header, the rail icon and its dot, the dividers, and the problems a panel reports.

### The `command` type

It runs something and shows what it printed, and it takes its command in one of two ways, exactly one required.
`command` is a command line, run by a fresh copy of the user's shell as they typed it, so pipes and quoting are the shell's business.
`script` is a path to an executable, relative to the config folder, absolute, or under `~/`, passed to the shell as ONE argument with no parsing of the path, so a space in it is nothing.
The type kept the name `command` for both: a one-liner is not a script and a script is not a command line, and Claude Code's statusline and hooks say `"type": "command"` for either.
`script` is deprecated: it still runs, and the panel notes what to give instead (`scriptGoingNote`, beside the folders' notes in `panels/deprecated.ts`), a script of the config folder moving into a plugin as a type of kind `command` and one under `~/` or absolute becoming a command line, which the login shell runs the same way; a later release removes it, and the app stops making `scripts/` then ([decided 2026-12-09](../decisions/0341-the-command-types-script-is-deprecated.md)).

A script resolves against the config folder ONLY, never the selected project, deliberately: a project-first lookup would change which code runs, not where — a repo with a file at the same path would silently replace yours, and since a panel runs on show and on a project switch, selecting a freshly cloned repo would run its executable unasked.
A project's own script is reachable, explicitly, as `"command": "./bin/status"`, which the shell resolves in the context directory.
The resolver is one function in main (`resolvePath` in `config.ts`) used by the panel's check and by the run, so the two cannot disagree about which file was meant.

The command runs in the panel's CONTEXT DIRECTORY — the active tab's cwd, else the selected project's repo root — so a worktree session's panel reports the worktree.
That is the one thing that differs between the two forms: a relative path INSIDE a command line is resolved by the shell against that directory, while a relative `script` resolves against the config folder, so the script travels with it.
The context reaches the command as environment variables only for now (`CLAUDE_UI_PROJECT_ROOT`, `CLAUDE_UI_CWD`, `CLAUDE_UI_SESSION_ID`, `CLAUDE_UI_CONFIG_ROOT`); JSON on stdin joins when a second type wants it.
With neither a tab nor a project the panel says "Pick a project to run this in." and runs nothing.
It runs when first shown, on Refresh, and when its context changes, which a tab switch, a project switch and stopping the tab you are on all do, and so does the tab's own session changing under it, on a `/clear` or a move into another folder, hidden or not once it has run (see A layout change keeps panels running).
It also runs on its `interval`, if it has one.
When it runs, the check before each run, each run's token, and asking main to run and to stop are one piece that this type and the list kind both go through (`PanelRuns` in `panels/runs.ts`, over the `RunGate`), so the two answer them by the same rules; each panel says only what it checks, what it runs, what it draws at each step, and the interval it runs on.

**An interval runs it out of sight too** ([decided 2026-10-07](../decisions/0056-interval-runs-out-of-sight.md)).
`interval` is the list kind's own declaration (`INTERVAL_OPTION`, ten seconds to a day), read through the same helper (`intervalOf`), and its timing is the list kind's too, through the same `RunGate`: a tick that long after each run ends, hidden or folded as well, and a first run when the tree first places the panel, shown or not.
So "does a panel's interval run out of sight" has one answer for both; here it keeps the rail's red dot true, where the list's reason is its count.
The gate counts the next tick from the end of the latest run it let through, and every run clears a tick still waiting, so no tick starts while the latest run goes; a run whose check finds problems sets no tick, and the ticks start again when a later check finds the panel can run.

**A tick holds what is on show.**
A run the interval's timer starts writes into a fragment out of sight, and the output on show stays as it was, with the header's word and the dot, until the run ends, with only the busy mark saying a run is going; then the fragment's text takes the output's place, whether the run failed or not.
The swap fills the same element, so the scroll stays where it was as far as the new output reaches.
A press and a switch still clear the body and show the run as it prints, as they always did: a press is asked to be watched and a tick is not, and clearing on every tick would empty the panel and send it to the top unasked ([decided 2026-10-07](../decisions/0060-tick-holds-output.md)).
Output a run left hidden, having found nowhere to run or that the panel could not run, is not held: it is from before that, and a tick starts afresh like a press.

**A tick that fails shows what it printed**, as a failed press does: a command's failing output is usually what it has to say, where a list's broken document has nothing to show ([decided 2026-10-07](../decisions/0054-failed-tick-shows-output.md)).

**A run can say when it runs next.**
Every run that starts gets a file of its own, named in `CLAUDE_UI_CONTROL`, unless the file cannot be made, which the log names; the run may write `name=value` lines to it; main hands the file's first 4 KB over on the run's end, as written, and the window reads it (`readControl`, tested), so what a run may say has its rules in one place, beside the one duration parser.
`next` is the delay for the next run only, in place of the interval or without one, or `off` for none; a run that says nothing leaves the next run to the interval, so a script that stops saying it never leaves behind an interval the file does not show.
It is held to the interval's own bounds, ten seconds to a day, read from the one declaration (`INTERVAL_OPTION`): a `next` outside them runs at the bound it crossed, with a note, where an interval outside them is refused, since the layout file is fixed by editing it and a run's word is gone by the next run; `0s` is no duration in either.
A line, a name or a last `next` the app cannot read is a note on the group's note line, beside the panel's own notes; every run's end replaces those notes with what that run's file got wrong, and a run that cannot run or finds nowhere to run clears them.
A run the app stopped itself as it quit says nothing, as the list kind already reads such a stop.
It is a file and not a marker in the output because what a panel prints is often somebody else's text, an issue's title or a log line, which could carry the marker; GitHub Actions deprecated `set-output` on stdout in favour of such a file for that reason.
The file is made in the system's temp folder, exclusively and readable by the user alone, since on Linux that folder is shared with every user, and removed when the run's end has been read; a crash, or a quit in the second a run's end can take, leaves it there, empty or nearly.

**`watch: git` runs it again when its working tree changes** ([decided 2026-10-08](../decisions/0065-watch-git.md)).
The working tree is git's view of the folder the panel runs in and everything under it, asked of git rather than watched file by file: one watch per directory, skipping a fixed list of heavy folders, measured 44,287 watches and 160 MB on a large repository, and Node's recursive watch takes one per file and per directory, past the system's limit there unfiltered; `git --no-optional-locks status --porcelain=v2 --branch --untracked-files=all` there took 0.07 s.
Main gives a fingerprint of it (`src/main/panels/git-state.ts`): what `git --no-optional-locks status --porcelain=v2 --untracked-files=all` lists under the folder, the size and time of each listed path, so a second edit of a file already changed counts, and the folder's own tree at `HEAD`, so a commit or a checkout counts only when it changes that folder, where `--branch` would have counted one anywhere.
`--no-optional-locks` keeps the look from refreshing the index, which a plain `git status` writes after a change while holding its lock, where the person's own git could fail on it; ignored files never count, by git's own rules.
`PanelRuns` looks 30 seconds after its last look answered, from when the tree goes live and out of sight too, as an interval's tick runs, through the panel's own check, so the folder is the one it would run in now; not while a run goes, nor while the panel cannot run, and what such a look finds wrong it keeps to itself, for the next run's check to say.
A change runs the panel once the next look finds the same fingerprint, so a burst of writes with no run between is one run, 30 to 60 seconds after the last; it is unasked, and holds what is on show as a tick's run does.
The fingerprint to compare against is taken when a run ends, and no look counts while one goes, so what a run writes itself runs nothing, and nor does what anyone else changes meanwhile; it is kept per run by number, so the end of a run a newer one replaced neither counts nor sets it.
It is for the folder last seen, and a look in another folder takes that one's fingerprint and runs nothing: a switch is a switch, which the gate answers as it always did, and not a change.
A folder in no working tree is a problem that stops the panel, since the option has nothing to watch there, with a word that Refresh looks again; git not answering the panel's check is one too, in git's own words, but it may answer later, so the panel asks again every 30 seconds, three times, saying which, and then stops asking until something looks again.
Only a look that is not a timer's starts those retries afresh — the panel's mount, Refresh, a reveal, a push from the config folder, a switch that runs the panel — and not an interval's tick, a change's run or a retry's own look, nor the redraws the tree makes, which is why a panel that cannot run looks again on coming into view and not on every redraw.

### Where a panel runs: the `cwd` option

Both the `command` and the `terminal` type take a `cwd`, one declaration (`CWD_OPTION` in `options.ts`) and one rule (`placement` in `panels/run.ts`, tested), because "where does this panel run" is one question with one answer on both.
Without it, the panel runs in the context directory: the folder the active tab's session works in ([§ Reading sessions](sessions.md#reading-sessions)), or the checkout picked for that session (below), else the selected project's root (`whereOf` and `resolveContext` in `panels/run.ts`).
An absolute or `~/` value is FIXED: that folder whatever is selected, so it runs with no project at all.
A relative value is under the context directory, so `"cwd": "packages/api"` follows the project into its subfolder — and a worktree session's panel into the worktree's copy.
The folder the run uses is the one main's check resolved, so the run goes exactly where the check looked, and `CLAUDE_UI_CWD` names it; the project and session variables are the selection at the moment of the run, empty when there is none.

**A panel names the folder it looks in, beside its title**, always, not only once it has followed a session elsewhere: in the badge a session row's worktree mark wears (`badge.css`), muted with the project's folder name for the main checkout, in the accent with the worktree mark and the worktree's name for a worktree, with the whole path its run goes to in its tooltip (`folderOf` in `panels/run.ts`, handed to the header through `setFolder`).
Only a panel the selection places names one: one with a fixed `cwd` does not, since nothing moves it, nor one that cannot run, nor a terminal, whose shells each name their folder in their tab's tooltip.
The app says it rather than each type, since where a panel looks is the app's decision ([decided 2026-10-26](../decisions/0111-app-names-panel-folder.md)).
It names the folder and not the branch, which the window cannot know without asking git.
The count keeps its place at the end, before the controls, and the mark gives way first when the header is narrow.
A press on the mark, or Enter on it, opens a menu naming the folder in full with that path, then the session's list of where the panels look, the one its worktree badge opens (`checkoutMenu`), and Copy path, with Copy Windows path under WSL ([UI conventions](ui-conventions.md#ui-conventions)), so neither the cut name nor the path is on a hover alone ([decided 2026-11-16](../decisions/0229-a-panels-folder-mark-opens-a-menu.md)).

**A checkout picked from the session's worktree list holds the panels there while the session is on show** (`AppState.picks`, read through `pickedFor` in `state/picks.ts`), whatever the session goes on to change: an entry of the list its worktree badge opens, or of Worktrees in its menu, points them at that checkout, and "Follow the session", first in the same list, lets go.
The list opens with a line saying so, since nothing else in a session's menu moves the panels.
The pick is the session's, not its tab's, so the list is the same and does the same on every surface it is on, a tab or none ([decided 2026-10-27](../decisions/0114-checkout-pick-is-the-sessions.md)); kept in memory only.
So closing a tab leaves its session's pick, and a `/clear` or claude's own `/resume`, which put another session in the tab, leave the panels following that session.
While the checkout picked is gone or no longer in the session's list, the panels follow the session, and the list ticks "Follow the session", the two read from the one rule.
The header's folder mark says a pick holds with the star a pinned session wears (`PINNED_BADGE_ICON`), and its tooltip says how to let go ([decided 2026-10-28](../decisions/0129-pick-holds-until-let-go.md)), as its menu does, whose list ticks the pick and offers "Follow the session".
The session's badge does not follow a pick, which is where you look and not what the session did, so while one holds the header can name another checkout than the badge's tone says.

A relative `cwd` resolves against the project and never falls back to the config folder ([decided 2026-09-24](../decisions/0019-relative-cwd-no-config-fallback.md)).
(`script` is the opposite way round for the reason given under The `command` type: a `cwd` only moves where your command runs, while a project-first `script` would change which code runs.)

**A fixed `command` panel does not run again on a switch**; it runs on first show, on Refresh and on its interval ([decided 2026-09-24](../decisions/0017-fixed-command-no-rerun-on-switch.md)).
The run is keyed on where it goes (`runKey`, tested): the whole context without a `cwd`, as it always was; nothing that changes for a fixed one; the folder it lands in for a relative one, so a tab switch within that folder does not re-run it.
A refresh on a timer is the `interval` option (§ The `command` type), answered for every type that takes it by the one gate, `RunGate`, and not by this option; so is a run's own word on when it runs next, through its control file.

### How a command runs

**Through the same shell as a session.**
`src/main/pty/shell.ts` holds the one login-shell invocation both use, so `PATH` is identical: the rc files that put mise, direnv and the MCP servers' tools on a session's `PATH` run for a panel too.
The command is a positional parameter of a fixed script of the app's, never interpolated into it.

**Measured: an interactive login bash without a tty prints two lines of job-control noise on stderr before anything runs (`cannot set terminal process group`, `no job control in this shell`), and `logout` on exit if it is still the parent when the command ends.**
Both are handled by shape rather than by filtering text: the spawn discards the SHELL's stderr, the script's first act is `exec 2>&1` so the COMMAND's stderr joins the one pipe — which is also what puts the two streams in true arrival order — and the command is `exec`ed in the shell's place, so nothing is left to say `logout` ([decided 2026-09-23](../decisions/0013-keep-interactive-login-shell.md)).

**Non-interactive, spawn and read.**
The spawn, its files, the cap, the timeout and the stop are `src/main/runs/runs.ts`; `panels.ts` adds what is a panel's: the shell's lines, the context, the token and a re-run.
No pty: stdout and stderr in one pipe, output capped at 1 MB and the run at 30 seconds, after which the process is stopped and the panel says so.
A process that never exits by design — a dev server, a watcher — is not this panel type.
Plain text is asked for with `NO_COLOR=1` and `TERM=dumb`, and escape sequences are stripped on top for the tools that do not listen, with a sequence cut at a chunk boundary held back until the next chunk completes it.

**Stopping is the group.**
The child is spawned `detached`, so its pid is a group id, and a stop is the same SIGTERM-then-SIGKILL escalation a session gets, shared from `shell.ts`, reading whether it worked from the child's own exit.
A re-run stops the run before it, removing the panel from the file stops it, and quitting sweeps every live run down the same path; hiding it does not.
A quit asked for while the window is open leaves the window running while the quit waits for the sweep to land, and it can still ask for a run then, so once the app is quitting main starts none, and the panel hears it as a run the quit stopped (`closeRuns`), and asks git about no working tree for a panel that watches it; a window closed on macOS sweeps without refusing, since a window opened again runs its panels afresh.
The end of the OUTPUT (`close`) and the end of the PROCESS (`exit`) are read separately: something the command started can outlive it holding the pipe, and once the leader is gone nothing may be signalled, since its pid may already belong to somebody else.

**`CLAUDE_UI` is deliberately not set.**
It is the marker the status hooks fire on, and a panel that happens to run `claude -p` must not report as a session.

**A run carries a token.**
The renderer mints one per run and every event echoes it, so output still in flight from a run just replaced never lands in the new run's body.

### The `terminal` type

Plain shells in a panel: the interactive login shell a session runs `claude` in, with nothing to run, each in a pty and an xterm of its own, as tabs in the panel's header.
Its options are `cwd` (see Where a panel runs) and `scope` (below).

**A shell stays put.**
A shell starts where the panel is placed at the moment it is made — the context directory, or its `cwd` — and stays there through tab and project switches.
A shell has state — the command you have running in it — so following the context the way the `command` panel does would kill that command on every switch.
So `+` after the tabs makes another shell where you are working now, Restart here in a tab's menu starts that tab's shell again there, and a tab's tooltip names its folder.
For a shell filed under a project, "there" is within that project: the selection where it is in that project, else the project's root (`ownWhere`), with the `cwd` option applied either way, so Restart here in All with another project's tab on show, or none, starts no shell in the folder of a project it is not filed under; a fixed `cwd` still starts it in that folder ([decided 2026-10-16](../decisions/0079-shell-stays-in-its-project.md)).
A shell's start is checked against the same project, so a restart's check and its start look at the same place unless the selection changes between them.
What that check finds wrong in a project other than the selection does not mark the panel as unable to run, as the selection's problems do, since that draws the problems in the panel's place and would hide every shell for one project's lack.
A start says so on that shell's screen, as a start main refuses does, and Restart here, checked before anything ends, leaves the shell running; either says so in the header too, with the rail's red dot, which are the panel's own and stay until another shell starts.
While the panel cannot run for the selection, no shell starts, another project's included, since it would run behind the problems where nobody sees it.
A tab is named after its folder, numbered from 2 when another of its project's has that name, and renamed with the app's name dialog, from its menu or a double-click, as a project or a group is.
A panel whose folder is missing says so in its place, like any panel that cannot run, and looks again whenever where you are may have changed (the project, the tab on show, or anything about the open tabs), whenever it comes back into view and whenever the config folder changes — with no button, being looked at is how a folder that has appeared since gets picked up ([decided 2026-10-17](../decisions/0084-switch-rechecks-terminal-options.md)).
Only the latest look at where you are says what the panel is, since main can answer an earlier one last, for a place you have since left.

**The shells are tabs inside the panel, not entries of its group** ([decided 2026-10-16](../decisions/0080-shells-are-tabs-not-group-entries.md)).
The tabs stand in the header where the title would be, so they cost no height, and the header grows only when they need more than one line: when they wrap, and in All, where each project has a row.
The header is the tree's, so the panel says what its tabs are through `PanelHost.setTabs`, as a list says its views through `setViews`, and the tree draws them (`panels/tabs.ts`) with the claude tab bar's own tab (`tab.ts`: its label, button, kebab, middle-click and drag), so the app has one tab, drawn in two places, and a later type gets tabs by saying them.
`setTabs(null)` puts the title back: with no tab the header is the ordinary one, and the line in the panel's body is the way in ([decided 2026-10-16](../decisions/0082-terminal-header-without-tabs.md)); the `+` comes with the first tab.
The rail keeps one icon per panel, counting the tabs of the project on show, or in All every project's, folded away or not.

**By project.**
The `scope` option is `project` or `global`, the words planned for every type: `project` shows the selected project's shells, and in All every project's, a row each led by the project's name, which takes the session list to that project, in the project order you set, as the tab bar shows its tabs; `global` shows every shell everywhere.
It defaults to `project`, except with a fixed `cwd`, whose shells do not follow the project; a value in the file always wins.
A switch never ends a shell: the other projects' shells run on out of sight, which is cheap, since an idle login shell measured about 5.7 MB against about 437 MB for a claude session (2026-10-16, bash on Linux).
A shell's variables name its own project, whatever is selected when it starts, and the session on show only where that session is in that project (`runContext`): in All with one project's tab on show, a shell of another project started then is not that tab's ([decided 2026-10-16](../decisions/0079-shell-stays-in-its-project.md)).
A shell filed under no project, as one made under `global` is, gets the selection, as a `command` panel does; one filed under a project gets that project whatever the scope says now.
The tab on show is remembered per project, and for All.
In All the rows fold to one, the row of the tab on show or the first with none on show, from the tab bar's own fold chevron laid on the header's bottom line, offered as the tab bar's is while there are two or more rows (`offerRowFold`), and the fold is kept with the shells; like the tab bar's fold, it bounds the rows, not the tabs ([decided 2026-10-16](../decisions/0083-terminal-rows-fold-in-all.md)).
A project's name over its row does NOT mark a project whose folder is gone, as the tab bar's does ([§ A session whose folder is gone](claude.md#a-session-whose-folder-is-gone)), deliberately: a shell there says so itself when it starts.

**Only you make a shell** ([decided 2026-10-16](../decisions/0078-only-you-make-a-shell.md)).
Showing the panel or switching project makes no tab; where there is none, a line says so, with New terminal, and a key on that line makes one, as a key does in a shell that has exited.
With nowhere to start one, such as All with no session tab on show, whose project a new shell would be filed under, the line says to pick a project instead, and `+` says the same.
The tab on show still starts its shell when it comes into view, so a tab brought back from the last launch runs again when its project is shown: that never adds a tab.
A shell started by a press of yours — `+`, its tab picked, Restart here, or the close that put its tab on show — takes the keys once it has started, if its tab is still on show; one started because the panel came into view, the project changed or the app launched does not, so it never takes the keys from wherever you are typing.

**Kept for the next launch.**
The shells are kept in the panel's own file, `panel-data/<entry id>.json`, beside a list panel's sessions (§ Types from the config folder): each tab's id, name, project and folder, in order, the tab on show per project, and the fold.
A tab comes back with no shell, which starts when it is shown, in the folder the shell was in when the app quit.
Main reads that folder at `before-quit`, before the sweep, from `/proc/<pid>/cwd` of each shell it was told the owner of when it started it (the panel's entry and the tab), since only main still has the shells by then, and a `cd` just before quitting would be lost to anything the window saved earlier.
The quit waits for that write at most as long as its cap for the terminals, the grace and half a second more ([§ Stopping a session is a request](claude.md#stopping-a-session-is-a-request-claude-may-answer-it-with-a-question)).
Where `/proc` does not exist, on macOS, for a shell that had already exited, and for a folder removed since, the tab keeps the folder it was made or last restarted in.
A save the window sent before it heard of the quit can reach main after it, so main keeps the quit's folders over any later write, and the window saves nothing once it knows it is quitting (`quitting.ts`, which the claude tabs read too).
A panel whose data main cannot hand over at all brings back no tabs and keeps none that run, rather than writing over what the file holds; a file that does not parse is kept beside itself, as any panel's is (§ Types from the config folder).
What was on screen is not kept: it would put whatever a shell printed on disk, tokens and environment dumps included, which is also why the log never records a panel's output.

**Closing asks while a command runs.**
A tab's cross, a middle-click on it and its menu's Close end an idle shell at once; while a command runs in it they ask first, naming the command, and Restart here asks the same way ([decided 2026-10-16](../decisions/0075-close-reads-foreground-at-press.md)).
What runs is read at the press from main (`terminal:foreground`): node-pty's name for the terminal's foreground process, which is the shell's own file while nothing else runs, so main compares the two by their last part and answers null for the shell itself.
MEASURED 2026-10-16 with bash on Linux: an idle shell reports `/bin/bash`, a command its own name (`sleep`, `vi`, the first of a pipeline), npm its title with its arguments (`npm run lint src/main`), a node script node's full path, and a nested `bash` reads `bash`, so a nested shell of the shell's own name reads as nothing running.
On macOS node-pty reports the executable's own name, cut to 16 characters, so `npm run dev` would read as `node` there, and can report nothing at all, which reads as nothing running (from its source, not measured).
A command left in the background is not the foreground, so a shell running only that closes without asking.
The question is the app's confirm dialog, which takes its caller's words (`confirmDanger` in `dialogs.ts`, with the delete's `confirmDelete` one caller) and opens on Cancel; it is asked once at a time, so a second close pressed while the first is being asked ends nothing.
The dialog keeps that rule for every caller too: a confirm asked while another confirm is up is answered no at once and asks nothing, since it would rewrite the one on screen and take its answer as its own — as a shell's close did, whose look at what runs came back while a session's stop was being asked.

**A shell that exits comes back on a key press.**
Its screen stays up with a dimmed line saying it exited and that any key starts a new shell, and the next key does, in its tab and its folder; the key is the ask, so it is not sent on to the new shell.
That is what VS Code's terminal does ([decided 2026-09-24](../decisions/0016-exited-shell-restarts-on-key.md)).
Its tab goes unfilled, as a tab with nothing behind it does.
The header says nothing of an exit, as it did with one shell (`exited N`), since several shells share one header; a start that fails still says so there, with the rail's red dot.

**The same pty path as a session.**
`terminal.ts` has one spawn for both — the terminals map, the data and exit routing, the stop escalation and the quit sweep — with the claude-specific argument building and the plain-shell start as two callers of it.
A panel's shell is therefore stopped and swept by the same escalation as a session, asked with `SIGHUP` where a session is asked with `SIGTERM`, since an interactive bash, zsh or dash ignores `SIGTERM` ([§ Stopping a session is a request](claude.md#stopping-a-session-is-a-request-claude-may-answer-it-with-a-question)), and nothing about it is a second implementation of a process the app runs.
Once the app is quitting, main starts no session or shell either, as it starts no panel run (`closeTerminals`).
It gets the `CLAUDE_UI_*` context in its environment and `COLORTERM=truecolor` and `FORCE_HYPERLINK=1` as a session does, and NOT `CLAUDE_UI=1`: a `claude` started by hand in it must not report as one of the app's sessions.

**One xterm, one router.**
The renderer's `terminal.ts` builds every xterm in the window (the font tokens, the neutral foreground, the canvas fallback, clickable links, what Ctrl+C and Ctrl+V do) and routes every terminal's output and exit to whichever sink bound its id, a tab or a panel.
The tab's claude-specific key handling — Ctrl+Enter and Shift+Enter as newline, Ctrl+Z refused — stays with the tab, handed to `createTerminal` rather than attached to the xterm, since xterm holds one key handler and a second would replace the shared one.

**Links open whole, and show where they go.**
A long address claude prints in plain text is broken over rows by claude itself, not wrapped by xterm, so a finder that reads the text sees only the first row's piece.
`FORCE_HYPERLINK=1` tells claude, and any other program that reads it, that the terminal takes hyperlinks (OSC 8): claude then sends each link as one, its whole address repeated on every row it breaks it over, so a press on any piece opens all of it; a `hyperlinks` setting in claude's own settings still wins.
Without it, claude sends hyperlinks only when the app inherited a variable naming a terminal it knows, as from Windows Terminal or VS Code, since nothing xterm sets names one.
xterm's link handler opens such a link in the OS browser, and main opens http(s) only; the http(s) addresses found in plain text open the same way.
Hovering either kind shows its address in the app's tooltip, since a program's link shows text of its own choosing.

**A file path claude prints opens in the Editor** ([decided 2026-11-25](../decisions/0260-a-path-claude-prints-opens-in-the-editor.md)), in a session tab's terminal only (`buildTab`), which registers two things from `ui/terminal-paths.ts`.
`filePathLinks` is a link provider: over a row, the pieces that read as paths (`pathsIn` in `rules/paths-in.ts`: absolute, `~/`, or relative with a folder or an extension, in ASCII letters, digits and `_ . ~ @ + - /`, a `:line`, a `:line:column` or a `#fragment` after it taken in, a URL left out) are asked of main (`resolvePaths`), and only those naming a file on disk become links, so a word that only looks like a path, such as `origin/main`, stays words unless there is such a file.
A relative path is read from the session's folder as the listing knows it, where it started or the worktree it moved to; a shell `cd` claude ran does not move it.
Main's answers are kept five seconds, since xterm asks again for each row the mouse crosses.
A path with a space, a bracket or a letter outside ASCII in it is found in pieces, and one claude breaks over two rows is two pieces, as for a plain-text address.
`sentLinks` takes over the terminal's link handler so a link claude sends to a file opens in the Editor too, any other link going where it went before ([decided 2026-12-01](../decisions/0289-a-link-to-a-file-opens-in-the-editor-at-its-heading.md)); for that xterm has to pass on links that are no web address, so a `mailto:` or `ssh:` link claude sends is underlined too, and a press on it says only web addresses open.
A link to a file as claude sends it is a path with no scheme, relative or absolute, as seen once with a heading's anchor after it; a `file://` address on this machine is taken too, in the terminal only, since the history's markdown refuses `file:` links, though none from claude has been seen (`linkedFile` in `rules/paths-in.ts`).
One router opens it, for the terminal's links and the history's alike (`openLink` in `panels/open-path.ts`): main resolves the path from the session's folder as for a printed path, and a link naming no file there says so in a toast, "Couldn't open <link>: no file there", a folder included.
A press opens the file through `openPath` as a press on a file in the history does, as a preview, and a spot after it asks the Editor to bring it into sight (`editorAsked` in the store, taken once by the Editor's view): a `:line`, `#L12` or `#12` that line, and any other `#fragment` the heading whose anchor it is (`rules/spots.ts`).
The anchor is github-slugger's, the package that makes GitHub-style heading anchors: lower case, what is not alphabetic, a mark, a decimal or letter number, connector punctuation such as `_`, a space or `-` dropped, spaces to `-`, and an anchor already taken numbered on `-1`, `-2`; it is read from the heading's source with its links unwrapped, where GitHub reads the rendered text, so a heading with `_` emphasis can differ.
Only `#` headings at the left margin count, outside fenced code blocks by CommonMark's fence rules, in the file as it is on disk; one in a quote or list item, or underlined with `=` or `-`, is not found.
A printed path carries a fragment of ASCII letters, digits, `_` and `-` only.
It opens the fold the line sits in under Changes only, and waits for a read of the file under way, whose draw would put the view back on the stepper's change.
A heading the file does not have leaves the file where opening it puts it, and nothing moves for a line past the file's end, inside a generated file still folded, inside a fold of a file read without its lines, or in a file that says a sentence in their place.
A panel's shell gets neither, so its output keeps the web links only.

**Ctrl+C copies a selection** ([decided 2026-11-12](../decisions/0220-ctrl-c-copies-a-selection.md)).
xterm sends Ctrl+C on as `^C`, and on Linux, where the app has no menu, the only key that copied a selection was Chromium's Ctrl+Insert, which few reach for.
While something is selected, every terminal copies it on Ctrl+C, says so in a toast as every copy does, and drops the selection, so the next press interrupts again; with nothing selected, Ctrl+C goes on to the program as before.
The key is matched by the letter it types, as Ctrl+V is, so on a layout whose C key types another letter, such as a Cyrillic one, it goes on as before.

**Ctrl+V pastes under WSL, and only there** ([decided 2026-10-21](../decisions/0096-ctrl-v-pastes-under-wsl-only.md)).
xterm sends Ctrl+V on as `^V`, and claude reads that as "paste an image": under WSL it looks for an image before it falls back to the text, through xclip or wl-paste where there is one and then `powershell.exe`, whose call took ten seconds the first time it was measured.
So under WSL every terminal hands Ctrl+V back to Chromium, whose own paste runs into xterm's textarea, and xterm sends it as one paste, bracketed where the program asked for that.
An image still reaches claude: a clipboard holding no text gives a paste with nothing in it (in the app under WSLg, as in the window's checks), which claude under WSL reads as an image paste, and Alt+V is its own image key there.
Elsewhere Ctrl+V goes on as before: on native Linux, handing it back would cost the image, since Ctrl+V is claude's only image key there and claude reads no image from an empty paste; on macOS, Ctrl+V is not the paste key, Cmd+V is, and claude keeps Ctrl+V, as in Terminal.app.
Whether this is WSL is claude's own rule, mirrored in main (`runsOnWsl`, src/main/platform/platform.ts) and asked once at startup, so the window never takes the key where claude would not read an empty paste as an image.

**Under WSL, a paste with no text may be files copied in Explorer.**
Such a copy reaches neither side of Linux's clipboard — Windows holds a file list, `wl-paste -l` lists nothing and X11 offers an empty text — so only `powershell.exe` can read it, and claude's own image check, which asks Windows only whether it holds an image, finds nothing.
So a paste from a key (Ctrl+V, Ctrl+Shift+V or Shift+Insert) that brings no text is held while main looks (`copiedFiles`, src/main/platform/clipboard.ts): at `wl-paste -l` first, since a screenshot looks the same from Linux and an image listed there is left to claude, which reads a png, jpeg, gif, webp or bmp one from Linux without asking Windows, then at Windows' file list, each path mapped by `wslpath -u`.
The window pastes the paths with their shell-special characters behind a backslash, joined by spaces (`pastedPaths`), which a shell reads as typed and claude splits into paths, attaching each image file; with none, the empty paste goes on as it came ([decided 2026-10-21](../decisions/0098-explorer-files-pasted-as-linux-paths.md)).
Not quoted, since claude splits a paste only at a space before a `/` or a drive, which a quote in front of each path would hide.
A middle-click is left alone, since it pastes the selection rather than the clipboard, and without wl-clipboard nothing is asked, since telling a screenshot from a file copy would then put a `powershell.exe` call in front of every screenshot.
Asking Windows took 0.4 to 1 s warm when measured, and nothing shows meanwhile.
Each shell fits its xterm from a `ResizeObserver` on its own box rather than when it is made, because a shell is made before its box is on screen and the box measures nothing yet: the hidden-pane trap, in its "not yet placed" form.
The same observer covers every later reveal — its tab picked, a switch on the rail, an unfold, a divider reopening a squeezed node — since each gives the box a size again.

### The `editor` type

Files open in the Editor, one for the window ([decided 2026-11-18](../decisions/0244-files-open-in-an-editor-beside-the-session.md), [as a drawer or docked](../decisions/0245-the-editor-opens-as-a-drawer-or-docks.md)).
Its view (`types/editor/view.ts`) is built once, apart from the layout, and draws, through the view of a set of tabs (`types/editor/set-view.ts`, `EditorSetView` over a `ShownSet`, here the store's set for the tab on show), one group of tabs, or two side by side ([decided 2026-11-25](../decisions/0270-the-editor-splits-into-two-sides.md)), each with a head of its own (`types/editor/group.ts`): its tabs, drawn with the tabs a panel's header draws (`HeaderTabs`), and in the last group's head the Editor's own buttons, Dock among them.
One controller (`types/editor/controller.ts`), started with the window, keeps it where the store says: in the drawer over the terminal area while it is not docked and open there, through the terminal area's asks, or in the Editor panel while it is docked.
Undocked with files open for the tab on show, the view is held in the drawer (`holdInDrawer`), laid out and out of sight, and listed on the drawer's rail as Files with how many are open; `showInDrawer` and `hideFromDrawer` show it and put it out of sight, and docking it, or no file open for the tab on show, lets go of it (`releaseFromDrawer`), which takes it off the rail; the keys go back to the live terminal only from the drawer, so a docked Editor keeps them.
Over a tab that stands alone, with no claude, none starting and no failed start whose terminal is still in view, the drawer stands over the whole pane for it, as it does for a history opened on that tab, with no scrim, and goes back beside the tab once it starts, where a standing history closes instead: the terminal area answers `showInDrawer` by the tab on show as it is then, and the controller asks again whenever the tabs change ([decided 2026-11-25](../decisions/0262-the-editor-over-a-cold-tab-takes-the-whole-pane.md)).
A file opened while it is not docked opens the drawer (`editorDrawer`), brings the terminal area it stands in into view (`hostOf('claude').bringIntoView`) as a docked one brings the Editor panel (§ The Editor panel below), and takes the keys, so `j` and `k` step through it at once; Esc, a press on the scrim, the last tab closing, the history taking the drawer, or any change of the tab on show closes it, and the keys go back to the live terminal when they were in the Editor; a press on the scrim then goes on to what lies under it, as it does when the history closes ([§ Opening it, and getting out](history.md#opening-it-and-getting-out)).
Dock and Undock switch the two, and docked or not is kept for the next launch with how it draws a diff (`editorUi`, `UiState.editor`), the window's rather than any panel's, since the Editor is one per window.

**The Editor panel** (`types/editor/panel.ts`) is only where it docks: a built-in type, bare, since the view brings its own head, which takes the panel's full-screen button while docked.
It says it has nothing to show (`setVacant`) while the Editor is not docked or nothing is open, so its group takes no room (§ Dividers and folding); the next file opened brings it back at its kept size, and a full-screen Editor whose last tab closes gives the layout back.
The type takes no options, and an entry giving one mounts only its problems, under the tree's header as any bare panel that cannot run, so the Editor never docks and opens as a drawer only, as with `"hidden": true`.
Every file opened (`openInEditor`, which sets `editorAsked` in the store) brings the docked panel into view through its host's `bringIntoView`, which the panel lends the controller with its body: in front in its group, the group unfolded, and the layout back from another panel's full screen ([decided 2026-11-26](../decisions/0274-opening-a-file-brings-the-editor-into-view.md)).
The panel tells the controller each time the layout draws it on screen (`setVisible`), as the drawer's opening and a group putting a tab's view back do, so a line asked for while the view could not be seen is brought into sight then.
The default layout gives it two-thirds of what it shares with the terminal, the width the drawer it docks from has.
The layout places it at most once (`addedBeside` on its declaration): a file that leaves it out gets it as a column right after the one holding the terminal area, in the nearest split of columns above the terminal's group, else beside the whole root, wrapped in columns as an added singleton is, with nothing said; it takes the default layout's share only where the terminal's column is that split's one other flexible child and has no size of its own, and an even part elsewhere, so the file's own shares still add up as they did.
No node of the file is moved or wrapped for it, so a size or a fold kept for one still means what it meant.
A second copy is refused where it stands, and an entry for it that has a problem does not count as placed, so one is added and the broken entry stays, saying why, as for a singleton.
Unlike a singleton's, `hidden` on its entry is honoured: the Editor then never docks, and has no Dock button, and files open in the drawer all the same.
Whether a panel is mounted to dock in is the store's (`editorDock`), set as it mounts and unmounts.
It is an ordinary panel, built afresh on each mount, so it is not one of the two elements that outlive the layout.

**Its tabs** are one per file, by its absolute path, whatever it is compared with.
A press on a file in the Explorer, or on a file a tool call names in the history ([What it looks like](history.md#what-it-looks-like) says why that one takes no double click), opens it as a preview, its name in italics, which the next file opened without keeping takes the place of; a double click on the row, or on the tab's name, or Pin in its menu keeps it, so the next file gets a tab of its own.
A tab's menu holds Pin while it is a preview, Copy path, with Copy Windows path under WSL, Move to the other side unless it is alone in an Editor that is not split, Move to new window, Move to the window showing ‹its file› for each Editor window, Close other tabs while its group has others, Close, and Close all, which closes its group, while there are others.
Close all files at the end of the head closes every file of the tab on show at once, on both sides, docked or in the drawer; docked, the Editor then gives back its room.
Closing the tab on show puts the one after it on show, else the one before.

**The split**: Move to the other side in a tab's menu puts the file in the other group, a new one on the right when there is one group, kept and on show there; a drag of a tab from one group's row into the other's does the same where it is dropped, the two strips sharing a drag group (`sortableTabs`, `HeaderTabs`' `dragGroup`, the `moveAcross` of the tabs contract), while any other strip keeps a drag inside its row.
A file has one tab in the whole set, so the split never shows one file twice.
The set keeps which group was last pressed (`focused`): a press anywhere in a group, or the keys moving into it, makes it that one, a file opened goes there unless a group has its tab already, which then becomes it, its tab on show is the file on show, which the Explorer marks and which takes the keys when the drawer opens, and its tab on show keeps the accent edge, the other group's a muted one.
Moving a side's only tab to the other side ends the split.
A step into a file whose tab is in the other group shows it there, makes that group the one last pressed, and closes the stepping tab.
The divider between the groups (`types/editor/divider.ts`, on `installSplitResizer` and the layout's `divider` look, as the docked history's is) shares the width, and a double click makes them even; each group keeps at least the smaller of 280px and 45% of the Editor, which leaves a tab's name readable beside the Editor's own buttons (decided 2026-11-25, after 200px cut it to a few letters), whatever share it was left at, also when the Editor narrows later (`view.css`); the share is kept in the set, so each session tab keeps its split for the run, and it starts even each time a split starts.
A group whose last tab closes goes, and the other takes the whole width.
The Editor's own buttons stay in place across a draw, so a press on one survives the draw that same press starts by making its group the one last pressed.
**An Editor window of its own** ([decided 2026-11-26](../decisions/0285-a-file-moves-to-a-window-of-its-own.md), [holding tabs since 2026-12-06](../decisions/0315-an-editor-window-holds-tabs.md)): Move to new window, or Move to the window showing ‹its file›, takes the tab out of its group and hands the file, with the Editor's picks as they are, to main (`toEditorWindow`, `src/main/window/editor-windows.ts`), which sends it to that window, or opens a new one for it, at 960 by 800 with no position of its own.
Main sends a file to the window that holds it already, whatever the request names, so no two Editor windows hold the same file, and counts a file sent as held at once, before the window's page says so; a file a window moves out leaves it before main looks; it tells the main window every Editor window with the keys of the files each holds, and each Editor window every other one (`onEditorWindows`, the store's `editorWindows` in the main window).
Opening a file in the main window (`openInEditor` in `src/renderer/state/editor-tabs.ts`), from any surface, asks first: a file an Editor window holds goes to that window, and while the Editor is not docked and its drawer is closed, with an Editor window open, any file the Editor does not hold for the tab on show goes to the window that had the focus last (`into: 'last'`), as a preview unless it is kept, with the spot a link asks for; otherwise it opens in the Editor here (`openHere`).
The rule is about opening: another session tab's set may hold a file a window holds, and a step moves within its own set, each window's and each session tab's, so either can still give a file a second tab.
A window a file is sent to is brought back when minimized (`restore`, which may give it the focus; unchecked here) and is shown without being given the focus (`showInactive`, then `moveTop`), so the keys stay in the main window.
A file sent before the window's page has asked for the file it was made for waits in main and is handed over right after that answer, since the page hears files sent to it only from then on.
That window loads a page of its own, `editor-window.html`, bundled from `src/renderer/editor-window.ts` apart from the main window's, through the same preload and bridge; it asks main for the file it was made for (`detachedFile`), kept, hears each file sent to it (`onEditorWindowOpen`), and draws its tabs as the Editor draws a set (`EditorSetView`), over a set of its own, one group with no split (`types/editor/detached.ts`), with Back to the main window at the end of its head for the tab on show.
**A tab dragged out of its window**, of the main window's Editor or of an Editor window: the strip tells a release outside its window, frame and title bar included, from the release's screen position against the window's own (`letGoOutside` in `panels/tabs.ts`), since on X11 the window a drag starts in hears its release wherever it happens (probed under WSLg, not elsewhere), and hands that point to its panel (`dropOutside` in the tabs contract), drawing its tabs again as said, so a tab the drag carried along its row stands where it was; a strip whose panel takes no such drop reorders or moves across as for any drop.
The Editor's set then asks main for the window at that point (`windowAt`, against each window's bounds, the asking window never), and moves the tab there as the menu's moves do (`moveToWindow` in `types/editor/window-moves.ts`), or, from an Editor window over the main window, sends it back; over no window, or over the main window from the main window, the tab stays, and in the main window a switch of session tab before main answers drops the move.
Electron tells nothing of which window lies on top, so where windows overlap an Editor window wins over the main window, the one raised last first (focused, made, or brought forward by a file sent to it), a window another app covers counts as well, and a window lying over the one the drag started in is not reached, since the release then falls inside the window it started in.
A tab's menu there holds Pin while it is a preview, Copy path, with Copy Windows path under WSL, Move to new window, Move to the window showing ‹its file› for each other Editor window, Back to the main window, Close other tabs while it has others, Close, and Close all while it has others.
Nothing of the main window's store reaches it: it holds files of any session and follows no session tab, so each file comes with the name of the session it belongs to where it belongs to one, a file outside git or an artifact (`DetachedFile.session`, from `detachedFileOf` in `state/editor-tabs.ts`), which its tab's tooltip says under the path (`TabSet.tooltipOf`) and which a move to another window carries on; its picks are its own, starting as the Editor's were when it was made, and its width is its own for Fit; after every change to its tabs it tells main what it holds and which is on show (`detachedTabs`), which names the window after the file on show, and once its last tab goes it closes itself.
Back to the main window sends main the file (`returnEditorFile`) and takes its tab out; main tells the main window (`onEditorFileReturned`), which opens it as a kept tab of the session tab on show, in sight, through `openHere`, never into another Editor window.
Main keeps nothing of a window across a restart, and closes every one as the main window closes, since one left open would keep the app from quitting, which it does outside macOS once no window is left.

What is open is the store's (`editorTabs`, written through `src/renderer/state/editor-tabs.ts`, with its rules, pure and tested, in `src/renderer/rules/editor-tabs.ts`, and each group drawn over the set it is handed, `TabSet` in `types/editor/group.ts`, which also says where a tab's menu offers to move its file), one set per session, by its id, and one while no tab is on show: switching session tabs switches the Editor's files, a move between drawer and dock or a layout change draws them again from there, a session closed and opened again in the same run gets its files back, and none outlives the run; a `/clear`, which puts a new session in its tab, starts with none.

**A tab is one of three kinds** (`FileRef`, a `Doc` each): a file of a checkout and a file outside git (`editor/file/`), both drawn by one file view, which asks its tab to read the file and draws what comes back, and a link's page (`editor/page/`); the Editor asks each only what it asks of a view (`DocView`).
**A link's page** (`PageRef`, `page/doc.ts`), opened from a link that opens in the Editor (`opens.editor`), from a session's mark or its menu, is one tab per page, by its url, apart from its file's, named by its title and version ([decided 2026-12-02](../decisions/0302-an-artifact-shows-from-its-source-in-a-sandboxed-frame.md), [made a page of any kind 2026-12-09](../decisions/0330-the-editor-shows-a-links-page-under-a-policy-its-kind-declares.md)).
Its bar switches between the page and its file, the file being the file view of a file outside git, and holds Reload and Open in browser.
The page is a frame sandboxed with `allow-scripts` alone, loading the address main gives (`pageFrame`, `src/main/files/page-frames.ts`): main finds the page in a link the session's plugins last printed that opens it in the Editor, serves the folder of its file under the `claude-ui-page:` scheme, by a random token kept for the run, with the page's own content security policy on every response, its own folder and the scripts, stylesheets and fonts of the hosts its link's kind declares (`page`, `pagePolicy`), and puts the file's time in the address; the window's own policy lets frames load that scheme and nothing else.
It is asked for again each time the tab is drawn and on Reload; while the tab stays on show, a frame whose address is unchanged is kept, with whatever was done on the page, so only a change of the file draws it afresh, and Reload always does; showing another tab, another session or the Source, or moving the Editor between drawer and dock, takes the frame out of the page, and it loads afresh when it comes back.
A file changed after the link was given says the page may differ from the one at its address, and one no longer on disk says so with Open in browser.
Opened while no session tab is on show, it goes among the Editor's files for when no tab is on show.
**A file outside git** (`SessionFileRef`, `session-doc.ts`), one no repository holds or one its repository ignores, shows its changes since the session first changed it ([decided 2026-11-23](../decisions/0259-a-file-outside-git-shows-its-changes-since-the-sessions-first-edit.md)): main (`src/main/diff/session-file.ts`) finds the session's first change of it that succeeded in its transcript and its subagents' (`src/main/sessions/touched.ts`), reading only what was appended since it last looked, takes the text the file had before it from that change's result, read again from its record rather than held, and diffs that text against the file as it is now with `git diff --no-index`.
The header says "Since this session's first edit"; where the text is not recorded, a line under the header says the changes cannot be shown, and the file shows as it is; a file the session never changed shows as it is.
With Changes only on, either of those says so in a sentence instead, as a file with nothing to mark does; a file past what main reads from disk is never shown whole.
A file no longer on disk says only that, whatever the session did to it, since there is nothing left to compare; main says so (`gone`) rather than diffing against nothing, which read as no change for a file the session created and as every line removed for one it edited.
It is read when opened, and when the view asks again, such as for whitespace or more context; nothing watches the file, and opening it again while its tab is open reads nothing.
**A file opened by its path** (`src/renderer/panels/open-path.ts`), as from the history, is asked of main first (`pathCheckout`): a file of a checkout opens as a checkout's file, compared with the question of the first reader still following that checkout, which may be a tab of the Editor rather than the Explorer, else Since branched, and stepping through that checkout's changed files, or through itself where its question lists no change in it; any other file, and one of a checkout whose read fails, opens as a file outside git, for the session on show, or for the session a link that opens a file belongs to ([§ Links](sessions.md#links)), so such a link opens with no session tab on show too.

**A checkout's file** (`editor/file/doc.ts`) shows the file's diff against what its opener asked: the checkout, the question and the commit the list was measured from, so the two describe the same diff.
Each tab that has been on show follows its checkout's changed files for its question in the window's one set of checkout reads (`src/renderer/panels/checkout-reads.ts`), and reads its file again whenever a read of them tells it something new, so it needs no panel beside it.
**One read of a checkout's changes serves every reader**: the Explorer and each tab follow the checkout there rather than each asking git and each watching the tree; it is watched on one `TreeWatch` while anyone follows it, a change found is read once for each question followed, and any read that finds the tree changed since another followed question was last read there reads that one again too, so a read for one question never hides a change from another's readers.
A read asked while the same one, of the same folder and question, is under way joins it; a reader is told each read of its question unless it says what the last one did about the same tree, so a file edited again reaches its tab even where the list of changed files reads the same, and a turn that changed nothing for the checkout redraws no Editor tab.
What a read finds, a newer commit to compare with or a new order of files, is written back to the tab in the store (`updated`), so the tab shows it again when it comes back on show.
Every file says "Read only" in its header, since nothing in the Editor edits a file yet.
How a diff is drawn, the view, hidden whitespace and Changes only, is the Editor's own pick, kept for the window (`editorUi`).
The diff's header is two rows: the file, then the view's menu, Hide whitespace and Changes only as switches, and the stepper; under 560px of header, which the row in words needs up to three-digit counts, the position turns to numbers (a container query, by the header's own width), and where the row still does not fit the stepper wraps onto a row of its own, in a header under about 290px a switch too ([decided 2026-11-25](../decisions/0261-the-diff-header-is-two-rows.md)).

**The whole file is shown by default**, its changes marked where they are.
Changes only, a switch in the diff's header, folds the unchanged lines between changes, five or more of them, fewer being shown, since a fold takes the room of what it hides: the whole fold on a press, or, on a fold hiding more than 20 lines, 20 at a time from the change beside it.
The unchanged lines are drawn from the file as it is on disk, which main reads up to 2 MB; a file it could not read, a deleted one or one past that, stays folded either way, a fold between changes asking git for that many more lines of context around every change, and the end of the file after the last change is not shown.
A fold opened stays open by its place among the hunks, so after the file changes it can open a different gap.
A file whose diff has nothing to mark, one with no change against its base, a rename, a change of mode, or both and nothing else, or one that changed only in whitespace while whitespace is hidden, shows whole, as it is, where its lines could be read, its header naming a rename; with Changes only on, or with no lines to show, it says why in a sentence instead, naming the rename and, in a checkout's tab, the two modes, where git's diff prints them for a file that stays a file.
Where switching a pick off would show something, a button under the sentence does it, in the row of actions a cold tab's pane draws (`.pane-actions` in `base.css`): Show the whole file for Changes only, Show whitespace changes for hidden whitespace; it changes the Editor's pick, as the switch does.
A line asked for by a link waits behind the button, and is brought into sight by the first draw with lines while the view can be seen, or once it can: its tab shown again in its group, the drawer opened, or the docked panel back on screen; the view showing another file, as a step does, drops it.
Hidden whitespace is what left nothing only where something did change: in a checkout's tab, for a file the list counts changed lines for, a file that drops out of the list counting none; in a session's tab, for a file whose text is not the text it had when the session first changed it, which main compares apart from the diff, since `-w` leaves no hunks either way.
A session's tab never says a mode changed: the text from then is written to a fresh file to compare with, whose mode says nothing.
Git's heading for a change stands over it, sticky, while the lines above it are folded.
Fit, the default view, draws the diff unified while the group the file is in is narrower than 600px and split from it, each group measured on its own, where Split and Unified hold at any width.
Split view is one grid of three columns in one scroller, so the two sides scroll together with nothing keeping them in step; a run of removed lines stands beside the run of added lines after it, the shorter padded.
The words that changed are marked in a removed line and an added one only where a run of removed lines meets a run of added lines of the same length, paired row by row, since lines of runs of different lengths need not be edits of each other.
A generated file is one line until it is asked for, a binary file and a file with nothing to show each say so in a sentence, and hiding whitespace reads the file again with git's `-w`.
A stepper walks the changes, by the buttons in the diff's header or `j` and `k` in it, on into the next file of its opener's order that has a change to step to, round from the last to the first, passing over a binary file, a generated one still folded and one with nothing to mark, and says which change of which file it is on.
The step takes the tab to that file, in its place, and the Explorer marks it; a file with a tab of its own already is put on show in that tab, and the stepping tab closes.
With no other file to step into it goes round within the file on show, its folds kept when it is the only file, and drawn afresh when the others were drawn on the way round.
A map at the diff's right edge has a tick per change, placed from the laid-out rows, and a press on one goes to it.
Line numbers are drawn from an attribute, so a copied selection carries none.
The code is coloured by its language, found from the file's name (`src/renderer/ui/syntax.ts`, Shiki with a picked set of grammars, [decided 2026-11-14](../decisions/0243-syntax-colour-by-shiki.md)), each side as one text, so a line inside a block comment the hunk does not show the start of colours as a comment: the new side is the file on disk, and the old side is built from it and the hunks, since outside the hunks the two are the same lines.
A side past 131,072 characters, a file not on disk, and a row whose line the side names is not its text (with whitespace hidden, or a file that moved between the reads) are coloured row by row instead, and again at every draw; a file in a language not picked is plain text, a language a picked grammar only embeds included.
Colours and changed words are ranges over the same text, so a changed word is marked over its colour, and the whole sides are coloured once for each read of the file, not again for each fold opened.

### The `session-view` type

A view of the sessions, drawn as the session list's own rows (`types/session-view/`), any number of panels of it ([decided 2026-11-25](../decisions/0264-a-session-view-is-a-panel-type-of-its-own.md)): its option `show` names the view by its id, one the app or a plugin ships, such as `claude-ui/views/now` ([§ Now](session-list.md#now)), or one of yours ([§ Views with sections](session-list.md#views-with-sections)), checked against the views in force as it draws, since those come from main after the layout is read; a mistake in its options, such as no `show`, is said in its place when it mounts and it draws nothing; an id no view in force has is said in the panel's problems, and before main has told the views it draws nothing and says nothing ([decided 2026-11-28](../decisions/0279-views-of-yours-are-files-in-the-config-folder.md)).
A view with sections is drawn under their headings; one without, as its rows under no heading, in its own order, whatever its `groupBy` says.
It asks its queries over every session but one on its way to the trash (`viewableSessions`), finished ones included, so the view's own query decides about them, as Now's `-is:finished` does.
It runs nothing: it follows the store as the sidebar does, on a frame after anything its queries or its rows read changes, and each minute, counting then whether on show or not, since its count stands on its rail icon, and drawing its rows only while on show, so its header has no Refresh (`actionLabel` null); its header's switch is the scope, All projects first and This project, kept per panel as a list panel's view is, and showing Now its count is the rows of Now's Needs you; showing any other view it counts nothing; where its entry gives no title it is titled by the view's name, read with the layout, which the views in force reach the window before, so a name changed while the app runs shows from the layout's next read, and by the id while no view in force has it (decided 2026-12-09, as a plugin's view's id grew long).
Its rows are a list of their own (`DrawnRows`, not the sidebar's), drawn by the flat sections' one renderer (`drawFlat`), so a row is the sidebar's row, its dot, marks and menu, but does not follow the sidebar's bulk mode.
It is not the `sessions` type with an option: that one is the sidebar, the window's one element, and the layout's only rule a file cannot break depends on its staying one.

### The `explorer` type

What changed in the checkout a panel looks in, read from git, what the session on show read or changed (This session, below), or every file there (All files, below): a type of the app's own, an instance per entry like `command` and `terminal`, which a layout places beside the session ([decided 2026-11-14](../decisions/0240-the-diff-is-a-panel-beside-the-session.md)).
Its options are `cwd`, the same declaration and rule as a `command` panel's, so it looks where one would run and names that folder in its header, and `folders`, how the tree draws a chain of folders that each hold only the next: a row per folder (`separate`, the default) or the chain on one row (`combined`) ([decided 2026-11-19](../decisions/0247-the-explorer-shows-every-checkout-of-the-session.md)).
The collapse-all at the end of the row over the list, drawn as the session list's is (`ui/collapse-all.ts`), folds every root and, in the tree, every folder each root's read lists then, so a root opened after shows its folders folded, as the session list's folds a project's groups with it in All; once every root is folded it opens everything, and with no root it is unavailable, saying so.
The diff covers the whole working tree of the checkout that folder is in, untracked files included, with paths from the checkout's root, and it watches that whole checkout for changes whatever subfolder it looks in.
**One tree over the session's checkouts** ([decided 2026-11-19](../decisions/0247-the-explorer-shows-every-checkout-of-the-session.md)): that checkout is the first root, then the repositories main finds inside the folder the panel looks in, up to three folders down (`nestedRepositories` in `src/main/diff/nested.ts`, which skips `node_modules`, `vendor`, `.git`, the worktrees `claude -w` makes, and the repository's own checkouts), named by their path from that folder and starting folded while they list no change, then the other checkouts of the repository its record lists (`SessionSummary.checkouts`), then the repository's main checkout when it is none of those; a root after the first that the record lists no change in starts folded, the main checkout then included; `explorerRoots` in `types/explorer/roots.ts` works them out from the record in the window, and a panel with a `cwd` of its own has no checkout of the session's.
A folder no repository holds, as a WordPress install holding a theme's and a plugin's repositories, has the repositories inside it as its roots, and says git's refusal of the folder only where there are none.
Each root is read and followed apart through the checkout reads, and draws a row of its own, its folder's name, then the branch it has out (`DiffSummary.branch`) behind the worktree mark where it is not the folder's own name, giving way before the name does, then its count, its files under it inside the session list's index line (`ui/members-rail.css`).
A line under the row over the list (`types/explorer/path-line.ts`) names where the topmost row in view sits, read from the root, the folders and the path each row carries as data attributes: its root's name, at most 40% of the line while folders follow it, then, in the tree only, since a flat row names its folders itself, the folders that hold it; it folds the folders from the root's side into one `…` until it fits or only the nearest folder is left, and then cuts the root's name further at its end, down to a few letters, so the nearest folder stays whole where that frees enough room, and redraws once per frame of a scroll, on every draw of the list and when the list's size changes, so it fits a narrower panel again and one drawn while out of sight; it is out of sight while the top row is a root's own.
A press on a part scrolls that root's row, or the first row at or under that folder, as far to the top as the list goes, and flashes it; a press on the `…` lists the folders it stands for in the shared menu, from the root down, each going to its row the same way.
With two roots or more, the jump at the end of the row over the list opens the roots with their counts in the shared menu, and a press brings that root to the top of the list, unfolded and flashed, as a project heading's jump does with a group.
The panel's count leaves out a root that starts folded, whether or not it has been opened since, which holds no change of the session's.
The Editor steps through the files in the list's order across the roots, each step carrying its own checkout and the commit it was read against (`StepFile` in `src/shared/editor/refs.ts`).

**Three questions, picked from the menu over its list**: Since branched, everything the branch did since it left its base, committed or not; Unpushed, against the parent of the oldest commit no remote has, so what the next push sends plus what is not committed; and Uncommitted, against `HEAD`.
All three end at the files on disk.
Since branched is taken against the merge-base of `HEAD` with the base, never the base's tip, or the base's newer commits would read as this branch removing them.
Its base comes from three layers, the branch's pick, the project's, the convention's guess (`upstream`'s default branch, else `origin`'s), the first two kept per project in `meta.json`, and nothing fetches ([decided 2026-11-14](../decisions/0241-a-diff-base-comes-in-three-layers.md)).
The row over the list names the base, marks a guessed one so, and puts where it came from in its tooltip.
**A checkout's base is picked in a dialog** ([decided 2026-11-20](../decisions/0249-a-checkouts-base-is-picked-in-a-dialog.md), `types/explorer/base-picker.ts`), from Change the base… in a root's menu while the root answers Since branched, or from the base words over the list while they name the base of the one root shown, which answers Since branched: the local and remote branches from one `for-each-ref`, but the one the checkout has out and any symbolic ref, only a remote's own `HEAD` naming a default, in groups, searched by name, each row's count asked as it comes into view, four at a time, and kept while the dialog is open.
A press selects a row and Save keeps it, a double click on a row or Enter on one selects and saves, Enter in the search saves what is selected, Save unavailable while it would change nothing; the selection is kept for the checkout's branch, and with Use for the whole project, under the list and unticked on opening, for the project instead, this branch's own pick dropped so this checkout follows it too, from the three layers main tells apart (`baseLayers` in `src/main/diff/bases.ts`, a kept one saying whether it is gone); the first row, Default, keeps no base of its own and says beside it what it then follows; a box over the search says what the panel last measured this checkout from and why, and what Save will do, or No change, with Undo, each line two lines high so the list keeps its place, each name a press away from its row; the list opens on the row selected, Default at its top, and a group's heading sticks to the list's top while its rows scroll under it; a row's tooltip says its branch whole and what it would count, or why it has no count; once main has kept or cleared a base, a save sent before the dialog was closed waited for, every read under way is waited for and every checkout the window follows is read again (`readAgain` in `src/renderer/panels/checkout-reads.ts`), since a project's base reaches every checkout of the repository and no working tree changed.
A root measured from the base its own branch keeps says `from <branch>` on its row while it answers Since branched, a mark of its own width, up to 11em and never more than 45% of the row, that does not shrink, so the name gives way instead.
The menu says beside Since branched and Unpushed how many commits each counts, in words, so the number is not read as files, and the row says how far the branch is behind its base, while it is, as a count with no action.
**Each checkout answers the panel's question, or one of its own** ([decided 2026-11-20](../decisions/0248-each-checkout-answers-its-own-question.md)): a root's row ends in a kebab whose menu names its branch and what it is measured from, once git has read the root, then Follow the panel, ticked while it follows the panel's question, then the three questions with the commits each counts in that checkout (`rootMenu` in `types/explorer/questions.ts`, beside what the toolbar's own menu draws its questions with, so the two say a question and its commits alike).
A root set on its own says its question on its row before its count, a mark that never shrinks, the branch giving way first and then the name; the menu over the list sets the roots that follow the panel and leaves a root set on its own as it is, and always names the panel's question ([decided 2026-12-02](../decisions/0305-a-question-pick-leaves-a-checkouts-own-question.md)).
With more than one root, or with one set on its own, the row over the list names no base and its menu counts no commits, since a root may answer another question or be measured from another base; a root's own menu says both.
Each root is read and followed for its own question (`questionOf` in `src/shared/diff/picks.ts`), the folder the panel looks in asked, from its second read on, for the question of the checkout git last named for it, and a read that finds the kept questions changed while it was under way reads again rather than draw; a file the Editor opens carries, for each file it steps through, the question that root's drawn read answers (`StepFile.question`), so a step from one root into another follows the second for its own.
The questions picked are kept in the panel's own data file (`panel-data/<entry id>.json`), the question for every root per session (below), a root's own by its folder for every session, which main forgets when it reads the file and finds the folder gone; a file that also holds how a diff was drawn, as the panel kept it before the Editor drew diffs, keeps only its questions; the list's view, flat or a tree, is switched in the panel's header and kept as a list panel's view is.

**This session**, the second scope, picked from a menu at the start of the row over the list, a button naming the scope on show and drawn as the question's (`.explorer-scope`), and kept per session beside the question ([decided 2026-12-02](../decisions/0293-the-explorer-lists-what-the-session-touched.md)), lists the files the session on show, or one of its subagents, read or changed with claude's file tools in a call that succeeded.
Main reads them from the transcripts (`touchedFiles` in `src/main/sessions/touched.ts`, the same incremental read that finds a file's first change), each with whether the session's first change created it or found it there, whether it was read, and whether it is still a file on disk.
The window groups them (`sessionGroups` in `types/explorer/session-groups.ts`) under the roots Changed reads, which it therefore reads too, a file going to the deepest that holds it, then the session's scratchpad, the folder `scratchpad` inside one named for the session id, then every other folder by path, one inside another listed as part of it, each group's files by path.
A changed file wears `A`, `M` or `D` (gone) in Changed's tones; a file only read has no letter, on disk or not, reads quieter (`quiet`) and ends in "read", and Files only read, an item of the scope's menu under This session, ticked while they are listed, leaves them out; the rows carry no line counts, and the panel counts the files changed.
A call counts only where it names an absolute path and its result is no error; a subagent's calls are read from `<session>/subagents/*.jsonl`.
The row over the list wraps rather than squeeze the base words below 8em, so in a narrow panel they take a line of their own under the scope and the question.
Each scope draws its own list (`FileList`), so its folds stay as they were while another is shown, and the panel asks the one on show for its sections, count, note, jumps and the row the Editor shows (`ListedScope`); Changed's rows are built in `changed-rows.ts` through `changed-scope.ts`, This session's in `session-scope.ts`, All files' in `all-files.ts`.
A press on a row opens the file through `openPath`, as a path the history names does; the row of the file the Editor shows is marked, whether it opened as a checkout's file or as a file outside git.
The scope's menu, opened under This session, says at its top, as a menu's header, what it lists and that a change made through a shell command is not listed, and so does the note under the list while it lists nothing; with files listed the list has no note, since a line under every list was too much (decided 2026-12-02).
It reads when Changed does, a change of the session on show included, since the gate's key holds the session's id; with a `cwd` of its own it lists the session on show's files under its own roots.
A file deleted between reads shows as gone at the next read, not when the checkout's working tree is read again.

**All files**, the third scope ([decided 2026-12-04](../decisions/0311-the-explorer-lists-all-files-a-folder-at-a-time.md)), lists every file and folder of Changed's roots without the repositories nested in the first, which are folders of its tree, and with the folder the panel looks in as the first root where no repository holds it (`filesRoots` in `types/explorer/all-files.ts`).
Every folder starts folded (`ListSection.foldersFolded`) and is read only once it is open, a root included: `AllFiles` lists each open root and every folder opened by hand inside an open one, as the look's folds say, so a folder kept open comes back listed on a switch of session or a restart.
Main reads one folder per call (`listFolder` in `src/main/files/folder.ts`): its entries, folders first, at most 2,000, the rest counted, each marked ignored as `git check-ignore` answers in that folder, so a nested repository answers by its own rules, unless the outer one ignores it or a folder above it, which greys all of it, and a tracked file is never named; inside an ignored folder every entry is ignored without asking, `.git` always is, and a folder git cannot answer for has nothing greyed.
A link to a folder is a folder, its tooltip naming where it points; a folder the list draws comes in as a `ListedFolder`, which `FileList` draws whether or not a file is listed in it.
It is always a tree, the header offering its flat list as unavailable while it is on show (`viewsFor` in `panel.ts`), with a row per folder whatever `folders` says.
A file Changed lists wears Changed's letter (`changeMark` in `changed-rows.ts`) for its checkout's question, from the reads Changed's roots are read with for this scope too, so the question and the base words stay over the list, and each root git read has its row as Changed draws it, its branch, the base its branch keeps and its own question, with the kebab they are picked from (`ChangedRows.rootParts`), with buttons of its own, while a root with no read, or one git refused, has no kebab; a repository nested in the first checkout is a folder of the tree here, its files lettered for its own question with no row to say so; and a folder with such a file under it, folded or not, ends in a dot in the tone of a change, a deleted file included, which has no row of its own; a folder git lists whole as untracked marks nothing, since with `--untracked-files=all` that is how it lists a repository inside the checkout, whose changes are marked only where it is one of the repositories read (inside the panel's folder, as `nestedRepositories` finds them, or another root); there are no line counts and no count, and it fails, with a note saying why, only when its first root cannot be read, another root saying "unreadable" on its row; a press opens a file through `openPath`, as This session does.
While it is on show, main watches each folder listed and open (`FolderWatches` in `src/main/files/folder-watch.ts`), one non-recursive watch per folder however many panels ask, and tells a change once the folder has stayed quiet for 300 ms; the panel lists that folder and every open folder under it again, since a `.gitignore` in it reaches them; a read through the gate, on Refresh or a turn's end, lists every open folder again; showing another scope or closing the panel stops the watches, and a listing that lands after either starts none.

**Each session has its own look** ([decided 2026-12-02](../decisions/0300-the-explorer-looks-per-session.md)): the question for every root, the scope, Files only read, and the roots and folders folded or opened by hand in each scope, kept in the panel's data file by session (`DiffPicks.looks`, with `lookFor`, `picksFor` and the `with…` writes in `src/shared/diff/picks.ts`, held for the panel by `types/explorer/looks.ts`), so a switch of session tab shows that session's look, and a session opened again later, after a restart too, comes back as it was left.
A session gets its look the first time it is shown, from the last question, scope and hiding picked, the panel's own picks in the file, which keep no folds, so a pick beside another session later leaves it as it is; nothing is written before the file has been read, since a write replaces all of the picks, so a pick made before then is held only until the file's picks replace it.
With no session on show, folds are kept nowhere, and are lost when a session is shown or the panel's data is read.
The list holds no fold state of its own beyond what it is handed (`FileList.useFolds`) and tells back after a press (`onFolds`): a root or folder not folded or opened by hand is as it starts, so a root that starts folded follows its section's starting state until pressed, and collapse-all opening everything opens each root by hand.
Main forgets a session's look when it forgets the panel's links to sessions that are gone, at the file's next write and at once when the app deletes the session.
The gate's key holds the session on show, so a switch of session reads again also in a panel with a `cwd` of its own, whose question may differ per session.

**A press on a file opens its diff in the Editor** (§ The `editor` type), with the list's order for its stepper, and the row of the file the Editor shows for the tab on show is marked; the panel itself is the list only, at its full width ([decided 2026-11-18](../decisions/0244-files-open-in-an-editor-beside-the-session.md), which replaces the panel's own diff and its layout by width of [0242](../decisions/0242-the-diff-panel-lays-itself-out-by-its-width.md)).
A second press on the same row within half a second is a double click, which keeps the file in the Editor; the list tells the two apart itself rather than by the browser's `dblclick`, since the first press can open the Editor, which moves the list, and a row moved between the presses gets none.
With the Editor panel switched off, a press opens the file in the drawer all the same.

Main does the reading (`src/main/diff/`), on git through the one runner main's read-only calls share (`src/main/git.ts`), and the parsing of git's output is shared and pure (`src/shared/diff/`).
A summary lists the files with git's letter (a copy as added, a change of type as modified, and `U` for a file git does not track), their counts, a rename's old path, and whether each is binary or generated (a lockfile by name, or `linguist-generated` in the repository's attributes); untracked files come after the rest, one row each up to 500, the rest counted under the list.
A summary that cannot be read comes back as git's own words rather than a refusal, which would reach the window wrapped in the bridge's message and git's whole command line.

**When it reads**: through the same `RunGate` every panel that runs something goes through, so on first being shown, on Refresh, and on a context change once it has read, when it moves where it would read; and unasked whenever its checkout's changes are read again for its question, which the checkout reads do when its working tree changes, watched on the same `TreeWatch` a panel's `watch: git` uses, so 30 to 60 seconds after a change, or when another reader's read finds the tree changed, and when the session on show changes status, a turn's start or its end, and then stays as it is for 2 seconds, which is how a turn's end reaches it while you work beside the session.
Each read checks the panel first, so it reads where its header says it looks.
**A switch of session** draws at once the last list read for that session while the panel stayed mounted, kept for the 20 sessions read last (`LastDrawn` in `types/explorer/reading.ts`), where it was read for the scope on show and each root for the question it answers now (`fits`), and reads again behind it; otherwise it shows an empty list saying the read is under way, never the other session's rows.
The read a switch starts takes that session's look first, so it asks each root for that session's questions; and every read asks the session's other checkouts and its repository's main checkout, from its record, while the panel's folder is inside that repository, beside the folder's own read rather than after it, the checkout holding the folder left to that read (`readRoots`).
A folder git cannot read says so in git's words, and nothing to list says so by question.

The list is the compact row of a list panel of changed files (`list.css`): the letter in its status's tone, the name after its folder, muted, in the flat list, and the lines added and removed at its end, each only when there are any; the tree puts a chain of folders that each hold only the next on one row, as a file tree compacts them, folders first and each level by name, a folder's name in a file's colour, its chevron telling it apart, so that only a row marked quiet is muted ([decided 2026-12-04](../decisions/0311-the-explorer-lists-all-files-a-folder-at-a-time.md)), and a folder folds as a list panel's row holding rows does, from its chevron or a press anywhere on it, kept per session (below).

### Types from the config folder

A folder under `panel-types/` is a panel type of the person's own: a `panel.json` manifest and the script it runs.
Each folder in `panel-types/` defines a TYPE, which the layout then uses for any number of panels, each with an id of its own ([decided 2026-10-14](../decisions/0071-panel-types-folder-name.md)).
It exists so a panel can be shared without being part of the app — the first one is a review queue fed by a task in another repo — and every choice below follows from that.
The contract itself, field by field, is `docs/panel-types.md`; this section is why it is shaped as it is.

**One list of fields per object, and the document is held to it.**
Each checker names the fields it reads in one list (`MANIFEST_FIELDS` in `types/folder.ts`, `OPTION_FIELDS` in `src/shared/options.ts`, `LIST_FIELDS` in `types/list-shape.ts`) and reads a field only through that list (`panels/fields.ts`), so a field it reads that the list lacks is a type error.
A test reads the document's tables and its lists of kinds and tones against the same lists, checks its marked examples with the checkers themselves, and holds its table of variables to what the runner sets: a field added on either side alone fails, the way the layout guide's icon list is held to the icon set.

**The folder's name is the type's name**, so the two cannot disagree, and a folder is shared by copying it.
A folder named like a built-in type, or with a name that cannot be a type's, is not read, and a note under the whole layout says so, since no single entry is where it went wrong.
Main reads the manifests in the same pass as the layout file and hands them over raw, as it does the layout, so the renderer resolves the layout knowing every type at once and never shows an entry as a type nobody has for the moment between two reads.

**A plugin carries types too** ([decided 2026-12-08](../decisions/0335-a-plugin-carries-panel-types.md)): each folder its `plugin.json` lists in `panels` is a type, named `<vendor>/<plugin>/<folder>` so no two plugins' types meet, read afresh with every layout read from the plugins in force (`pluginTypes`, `src/main/plugins/panels.ts`) and checked by the same `checkManifest`, its mistakes named at its folder in the plugin.
Its script is JavaScript, run on the app's own Node with the plugin's data folder ([decided 2026-12-08](../decisions/0334-every-script-a-plugin-runs-is-javascript-on-the-apps-own-node.md)), so it needs no executable bit; main lets it start only while its plugin is in force and the script lies inside a folder it lists (`pluginPanelRun`).
An entry naming a type of a plugin not in force says why, the plugin's name being the start of the type's (`validateEntry`).
`panel-types/` is deprecated for it ([decided 2026-12-08](../decisions/0336-panel-types-is-deprecated.md)): still read, with one note under the window naming the types read from it (`folderTypes`), until a later release stops reading it.

**The kind decides the rest.**
A manifest names what kind of panel it is, and the kind brings its own options and behaviour: `list`, and `command`, a type whose script's output shows as the `command` type's does, mounted as the same panel (`mountCommand`), which is given what it runs (`CommandRun`: the built-in entry's command line or script, or the type's script, its declared options and its manifest's interval), so the two are one implementation ([decided 2026-12-09](../decisions/0340-a-panel-type-can-be-of-kind-command.md)); a type of kind `command` a plugin carries runs on the app's Node with its stderr read as output too, two pipes rather than the shell's one, so their order across the two is the order chunks arrive in, and its default icon is `command`.
So `cwd`, `interval` and `watch` are the list kind's own, not something every panel takes: a shell has nothing to re-run, so the `terminal` type takes `cwd` and a `scope` of its own, while the `command` type takes all three, as the same declarations.
A manifest is checked like the layout file — every mistake named, each prefixed with its file — and a type whose manifest is wrong is still a type, so every entry of it says what is wrong where the panel would be.
A field the manifest does not know is a note, not a mistake, and the same holds for the list a script prints: both are a contract a shared type is written against, with a `version`, so a field a later version added is ignored here and only a version bump is a break.
An edit to a manifest mounts that type's panels afresh: the type carries a revision, and the mount signature includes it beside the entry's options.
A manifest declares an option as a `text` or a `list`, a list's items being texts, or objects of the `fields` it declares, each field declared as an option is and checked by the one function that checks a manifest's options; a field is a `text` only, for now (2026-10-14), so no field is a list until that check allows one.
A list reaches the script as JSON in the same `CLAUDE_UI_OPTION_<NAME>` a text does, since a variable holds a string: exact for any character, and one parse in a script; a text stays as it is written, so nothing written for a text changed ([decided 2026-10-14](../decisions/0069-list-option-as-json.md)).

**The script describes and the app acts.**
A list script only prints; opening a row's link, or a link in its detail, is the app's, through the same route every link leaves by, which takes http and https only.
That is the decision the whole shape rests on ([decided 2026-09-29](../decisions/0042-script-describes-app-acts.md)): a script that prints can do nothing beyond running unless the person presses something.
It is also why nothing a script prints is ever markup: every row is built as text.

**Stdout alone is the list.**
A list run asks the runner to keep stderr apart: the script's stdout and stderr go to two pipes of their own, and the login shell's own output is discarded, so nothing an rc file prints can land in front of the document (measured against the real shell); a plugin's type has no shell in front of it, its script's stdout and stderr being the app's Node's own.
The `command` type still merges the two, in arrival order, since it shows what was printed.
Stderr's end is kept as the reason a failure gives: mise, for one, writes the task line there on every run.

**When it runs.**
On first being shown, on Refresh, on a context change once it has run, shown or not, as a `command` panel does, and on its interval, all through the same piece (`PanelRuns`, § The `command` type); the interval also runs while the panel is hidden or folded: the count on its rail icon is the point of a queue, and a count that stops while you are not looking says something false.
The first run of a panel with an interval is when the tree goes live, shown or not.
A run may say when it runs next through its control file, as a `command` panel's may (§ The `command` type); what the file gets wrong sits on the note line beside the type's notes and the list's own.
`watch: git` runs it again when its working tree changes, as it does a `command` panel (§ The `command` type).
The interval is ten seconds to a day: at least ten seconds, so a typo cannot start a script every second, and at most a day, which also keeps every wait well inside what a timer holds — past 2^31 − 1 ms (about 25 days) a browser's `setTimeout` wraps the delay to a signed 32-bit value, which up to about 49 days turns negative and fires at once, and beyond fires after some shorter, wrong delay, so a longer interval ran at the wrong time, mostly at once, every time.

**The sessions it is given.**
Every run gets the sessions the app has, in a file named in `CLAUDE_UI_SESSIONS`, so a type can choose its rows from them; live values keep the rows it chose current between runs, without a run ([decided 2026-11-02](../decisions/0152-sessions-snapshot-per-run.md)).
It is built per run by the window (`panels/snapshot.ts`), which alone holds every part of it together: the session list, statuses, read marks, needs-you and set-aside marks, groups, and each session's links of the plugins' kinds with what their plugin last told of them ([decided 2026-12-07](../decisions/0327-the-sessions-file-gives-each-sessions-links.md)).
Main writes it to a file made as the control file is, readable by the user alone, and removes it when the run ends; a crash, or a write that fails partway, leaves it behind with the rest of the temp folder.
It is data, never the app's words: a reason is its `type`, that type's `category`, `at`, and the link it is of or how the app closed, since the app's own lines (`needsYouLines`) open with "Needs you —", which is the tooltip's and wrong under a Needs you heading.
The fields are the ones a type needed, sorted by id so a new order is no change; pins, notes, worktrees and when a session was last active stay out until a type asks, the last above all, since it changes on every message.
A status is what the session's claude last reported, filtered to the ones the docs name, and null rather than guessed for a session with no report, never having sent one or its report forgotten when its claude went.
**A session's place in the strength order comes with it** ([decided 2026-11-17](../decisions/0232-the-sessions-file-gives-each-sessions-rank.md)): `rank` is where what its dot shows stands (`rankOf` of `shownState`, the dot's own rule, without a tab's `stopping`), `muted` whether its set-aside mark holds its reasons back (`mutedNeedsYou`), and its reasons come in the order the app ranks them (`rankedReasons`), so a type sorts as the app does instead of keeping a copy of the order and of the mute.
On this machine's scale, about 550 sessions not finished, a snapshot of that shape measured about 200 KB and under a millisecond to serialise (synthetic sessions, 2026-11-02), so every list run gets it rather than only a type that asks; asking first comes if that stops being small.
Its shape is the one the `page` kind's API would serve.

**`watch: sessions` runs it again when the snapshot changes.**
The list kind's `watch` takes it beside `git` (`LIST_WATCH_OPTION`); a `command` panel is given no snapshot, so its `watch` does not.
`PanelRuns` hears of every change to the slices the snapshot is made of (`SNAPSHOT_SLICES`, through the host's `watchSessions`), and once none has come for 2 seconds builds the snapshot and compares it with the one the latest run was given: a difference runs the panel, unasked and out of sight too, as a change in a watched tree does.
Not before the panel has run, nor while a run goes, whose end looks again, nor for a panel that cannot run; a run that found nowhere to run does not look again, since its snapshot would differ every time and run it in a loop, so a change during its check waits for the next one.
2 seconds is the moment of one turn's end, its status and its read mark landing together ([decided 2026-11-02](../decisions/0153-watch-sessions-waits-two-seconds.md)).

**Never an empty list for a broken run** ([decided 2026-09-30](../decisions/0044-broken-run-keeps-list.md)).
A run that fails, or prints something that is not a list, says so.
With a good list already there, the list stays under a line saying when the run failed and why, and that list's count stays beside it; the line unfolds stderr's last lines, or the list's mistakes, under it, folded at first so the list keeps its place, and a failure that wrote nothing has nothing to unfold ([decided 2026-11-16](../decisions/0230-a-failed-runs-lines-unfold-under-its-line.md)).
Without a good list the panel says it is unavailable, quoting stderr's last lines.
Before the first run has ended it says it is waiting, which is neither state.

**What it looks like is the app's.**
That is the default rather than a limit: a type is to be able to overrule it in a later version, and until then it chooses from the words the contract offers, such as a row's `tone`.
A row is the card a session row is, and a section heading the sidebar's group bar, built by the same builders (`card.ts`) and drawn by the same rules rather than restyled, so a section's heading pins to the top of the panel while its rows scroll under it, as a group's does in the sidebar; a row's tone is the status colours on its leading edge, where a session row keeps its accent bar for "open in a tab".
A row's first line can carry a lead before its text and a trail after it, which the text gives way to; a lead is coloured by a tone of its own, from the same words and the same one map of tone to colour (`tone.css`) as the row's edge, so a mark on a row never grows a palette of its own, and it never takes its row's tone, which would put a coloured edge on every row whose mark is coloured.
A row's `detail` is lines of parts rather than a string, so that a part can be a link of its own, and so that the separator between parts is the app's to draw rather than characters inside the script's text.
The list names the separator once, ` · ` without one, and a row may name its own, which a row it holds does not take, so a list says it once for every level.
There is no string form beside it ([decided 2026-10-14](../decisions/0068-detail-lines-of-parts.md)).
A part's tone comes from the same map as a lead's, and its colour never reads its row's: only a part whose own tone has a colour sets one, which otherwise leaves a link its accent.
A link in a detail line is an `<a>` sent to the browser by the helper the history's links use (`routeLinks`, `external-links.ts`), and the row's own click leaves a press on it alone; a part with another verb is an `<a>` without a link, which `list.css` gives a link's underline and pointer, since the browser's own link rule reaches only an `<a>` with one, whose press wins over the row's as a link's does.
Hovering a link shows only what the type says: whether a row shows where it goes is the type's choice, as everything a press does is (below; [decided 2026-10-30](../decisions/0150-link-hover-is-the-types.md)).
Each line, and each part and separator in it, is kept by its place (`keyed.ts`), and a part by whether it links, has another press or neither, so a press on a part survives a run that changes what the line says.
A row can hold rows (`children`), drawn after it a step further in, as siblings in its section rather than inside it, so a row stays the same element by its key wherever it sits, and a run that changes only its level, leaving its place among the section's rows, does not lose a press on it; it folds them from a chevron, or from a press on its text or the lines under it, outside its parts with a press or a link, when it has no press of its own, and its folds are kept by key, in memory, while the panel stays mounted, as a section's are by title.
A section's count counts the rows that hold none, since a row holding rows only groups them.
A list can name `views`, the ways its script prints it, and with two or more the panel's header draws a switch between them beside Refresh: the first header control besides the one button that a type asks the tree to draw (`PanelHost.setViews`), as it draws the count, so a type that is not bare still builds no header chrome of its own.
A pick is the panel's as a group's picked panel is the group's: a layout entry's `view` is what it shows without one, read as the layout says it now rather than as it was when the panel mounted, since an edit of `view` alone does not mount it afresh; the app's file beside the layout keeps a pick only where it differs from that, or from the first view when the entry names none; the script is given the view on show as `CLAUDE_UI_VIEW` and a pick runs it again.
An entry naming a view its list does not offer is said in the group's note line, which only the list's views can tell, so the layout's own check looks at the shape alone.
The switch marks what is on show as a rail marks its panel, filled at rest, takes no pointer or hover on it since a press there does nothing, and is drawn again only when what it says changes, so a press on it survives a run offering the same views.
A built-in panel can offer a view it cannot show now with the reason (`PanelView.unavailable`): its button is unavailable and says why, the switch marks the first view that can be shown, and the pick is kept for when it can again, as the Explorer's All files does with its flat list.
The count on a rail icon sits inside the button, under the icon on a vertical rail and beside it on a horizontal one ([decided 2026-09-30](../decisions/0046-rail-count-inside-button.md)).
The icon's tooltip and label say the count whole.

**What a press does is the type's, from one vocabulary of verbs.**
An action's button, a press on a row and a press on a part each name a verb: `session`, `open-session`, `open-url` or `copy` ([decided 2026-10-30](../decisions/0151-press-verbs.md)), and every press but a part's link ends in one place (`perform`), so a verb does the same wherever it is pressed; a part's `open-url` is an `<a>` with its link, which the list's link route opens (`routeLinks`), into the same browser.
A verb is a description the app carries out, so the script still only prints; a type decides what its rows do.
A row or a part has no `href`: `open-url` says it ([decided 2026-10-30](../decisions/0149-href-dropped-for-open-url.md)).
A list still writing one draws, since an unknown field is ignored, without its links; a row without a press still folds its children.
A verb this build does not have leaves an action out and a press as none, as an unknown field is ignored, so a later build's script still draws; two verbs this build has on one object are a mistake, since which one happens would be a guess.
`copy` goes through the same helper as every copy in the app (`copyText`), its toast once copied in the type's words when it gives some and "Copied." otherwise, and never empty, since a copy that says nothing is the one that seems to do nothing, so copying behaves the same everywhere while the words are the type's.
`open-session` goes to the session (`openSession`), switching project when it has to; an id the app has no session for says so in a toast rather than doing nothing.

**A row can ask for a session, and only ask.**
A `session` action is a button on the row, or an item of its menu, or a press; pressing it hands the app a request (the item, the prompt, the name, the folder the panel last ran in), and the app opens its own dialog on it: the project, the group, the name and the first prompt, all changeable, and nothing starts before Start.
A row shows its first actions as buttons, as many as the list's `buttons` says, 1 without one, and the rest in a menu behind the app's own kebab, last on the row, as a session row's kebab is ([decided 2026-10-14](../decisions/0070-list-says-how-many-buttons.md)).
A row does not say it for itself yet.
The kebab lists its items afresh at each press from the row as the last good run left it, and an item does its action only if the row still offers it when chosen, by all it says, as a button is kept by all it says, so a menu left open across a run never asks for an action the run took away.
That dialog is the trust line for a shared type: a prompt runs with the person's permissions, so what a panel from anyone asks claude to do is always read first.
The projects offered are the switcher's, in its order and without those whose folder is gone; the one the panel's folder is in comes first, found as the deepest project that folder sits under (`projectFor`), and the folder itself is offered when it is in no project yet.
The group comes first as the one last picked from that panel in that project, while it still exists; making one is left to the session list, since the app never makes a group nobody asked for.
Start goes down the same path as any new session (`openNewSession`), with the name as `--name` and the prompt as claude's positional first prompt — placed LAST, after `--` and after the user's own flags, since a flag taking several values swallows a prompt after it and a prompt starting with `-` reads as a flag (both measured against claude before this was built).

**A row leads back to its sessions.**
The row asks its host for the sessions its item started that the app still has, latest first, and draws the latest's status dot with the session list's own classes, a count beside it when there are several.
A press goes to the session — its project and its tab, as every opening does ([§ A session's menu holds everything about it](claude.md#a-sessions-menu-holds-everything-about-it)) — since the session is often in another project than the one on screen; with several, the app's menu offers them, each led by its own dot as the mark draws it, since a menu item that is a session takes a session's dot rather than a roll-up's.
A row that names a session (`session`) draws that session's dot in the mark's place, and beside it the session's note mark while it has a note, the one the session list draws (`note-mark.ts`), whose press asks the session list to edit the note (`editNote`); the type has no field to switch it off ([decided 2026-11-11](../decisions/0213-a-panel-row-shows-its-sessions-note-mark.md)).
The marks are repainted IN PLACE whenever the renderer repaints sessions itself (the switcher's roll-ups, the tab bar, the list), batched to once a task, so a status event never rebuilds the list under the pointer.
A link whose session the app no longer has is simply not drawn, whether or not main has forgotten it yet.
A second Review on such a row opens the dialog on CONTINUING the latest session, since that session holds what the first look found: stopped, it is resumed with the prompt as its first (`--resume <id> -- <prompt>`, checked against claude in print mode before this was built); running, it is brought into view and the prompt is not sent, which the dialog says before anything happens, because typing into a live session could land mid-turn or on a question and is never the app's to do.

**Which session a row started is the panel's data, kept by the app.**
One file per entry, `panel-data/<entry id>.json` in the app's data directory, with the sessions its rows started (by session id: the item's key, its text, its link, when) and the group last picked per project; a `terminal` panel keeps its shells in it too (§ The `terminal` type), and an `explorer` panel its questions, its scope and whether This session lists the files only read (§ The `explorer` type).
Not in `meta.json`, so a panel's data cannot damage the app's, and not in the config folder, which is what gets shared while a session id means something only on this machine.
The app writes it, never the script, which never learns a session id: the id is minted before the tab exists and the link written first, so the row can lead back to the session from the start.
A file that does not parse, or is of another version, is kept beside itself rather than overwritten, and an entry that is not sound is dropped and logged.
A file's reads and writes go one at a time, the window's reads among them: the window is told of a write once it lands, and a read that overlapped the write could answer with the file as it was before.
A link to a session that is gone is forgotten at the file's next write, whatever removed the session — the app's own delete, Claude Code's transcript retention (`cleanupPeriodDays`), or a hand — and at once when the app itself deletes it ([decided 2026-09-30](../decisions/0045-panel-links-forgotten-when-session-gone.md)).
"Gone" is the app's own measure of a session existing: a transcript on disk, looked at rather than taken from the listing's cache, or a tab holding it, since a session that has sent nothing yet has no transcript and lives only in its tab.
The session being linked at that moment has neither yet, so it is kept.
A check that fails forgets nothing.

### Panel state

Where the tree was left lives in the app's file beside the layout, `layouts/default.local.json`, and never in the layout file itself: the sizes dragged to, the folds, the panel picked in each group and the view picked in each panel, per node or entry id, in the layout's own field names (`{ "nodes": { "drawer": { "size": 0.25, "folded": true } } }`), each winning over the field of that name in your file.
It is the layout's half of the pair the settings make (see The config folder), for the same reasons, and every field in it is one your file can carry, so keeping one for good is moving it there.
It keys on the file's ids, so an edit that renames a node starts it fresh rather than handing it another node's state.
Only what differs from your file is kept: a fold back to what the file says, or a pick of the file's `active`, takes the app's away rather than copying it (`keptOver`), and a size you change in the file counts at once for a node you have not dragged.
A double-click on a divider that drags takes every size kept for that split's children away, which is the file's sizes back.
The window changes its own state at once and asks main to keep it (`setLayoutState`, `src/main/panels/layout-state.ts`), which checks every change by the rules the window reads the file by (`nodeStateProblem`, `withNodeChanges` in `src/shared/panels.ts`); an id the layout no longer has is dropped at the next change, since what was kept for it is only a size, a fold or a pick.
Main reads the file with the layout, in turn with the writes to it, and says whether its text is what the app itself last wrote: if it is, the window's own state is as new or newer and stands; if a person wrote it, the window takes it in.
A mistake in it is named under the node it is about, or under the window for the file as a whole; one that does not parse is toasted, the window keeps what it has, and nothing is written over it.
Before the config folder this state was kept in `meta.json` as `UiState.panelState`; the first read moves it, once, worked out by the window against the tree since only it knows which node is which (`stateFromPanelState`), and `moved` in `meta.json` records it so a reset does not bring it back.
A split's dragged px become pixels for a pixel child and shares of what they shared for the rest, which shows the same, and the sidebar's width from before it was a node goes the same way.
