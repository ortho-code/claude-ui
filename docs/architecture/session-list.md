# The session list

## Selecting several

The session list has a bulk mode, so that a project's or a group's sessions can be stopped, closed, marked finished, set aside or moved in one go rather than a tab or a row at a time (`sessions/bulk.ts`).
Select sessions… in a project's or a group's menu enters it with every row drawn under that heading ticked, a folded group's included, and Select… in a row's menu with that row ticked; only the row's menu has it, of a session's menus, since it acts on the list.
In the finished view both work too, and where the rows the bar acts on are all finished it holds only what fits a session put away, Unfinished and Delete… (below).
Turning that view on or off keeps bulk mode and its ticks, as a new search does: the bar acts only on the ticked rows on show, and offers what fits them, so a tick carried from one set into the other is not acted on until its row shows again ([decided 2026-11-26](../decisions/0275-a-finished-row-acts-by-its-own-session.md)).
In it every row and heading has a box; a press on a row ticks it rather than opening it, a Shift+press ticks the run from the row last pressed, or from the last row Select sessions… ticked (`tickedRun`, `ticks.ts`), and a heading's box ticks every row under it, or unticks them all once every one is.
The line under the header counts every session ticked, with Done, and where some of them are not on show, whatever hides them — a search, the finished view, the project picked — says how many in a button that lists them, each unticked by a press, or all at once ([decided 2026-11-27](../decisions/0276-every-act-unticks-what-it-acted-on.md)); Esc ends it too, unless it was typed where text goes or into a terminal, where claude reads Esc, or a menu, a dialog, a side popover such as the query's help or the filter's calendar is up, which Esc closes instead.

Bulk mode is a slice of the store (`bulk`, `state/bulk.ts`), apart from what narrows the rows, so whatever narrows them, a search today and a view later, has the same boxes and the same bar.
It is not kept for the next launch: it is a moment of deciding, not a place the list was left in.

The bar at the list's foot acts on the ticked rows the list draws (`tickedOnShow`), a folded group's included, since folding only hides them: a row a search leaves out stays ticked, and comes back ticked, but nothing acts on it while the list does not draw it.
Every act unticks the ticked rows it was pressed for once it goes ahead, whether their rows leave the list or stay and whether or not it had something to do for each, as Stop for one not running; Delete… unticks them on the yes, before the files go, and a session on its way to the trash is never counted as out of sight; an act whose question or dialog is called off unticks nothing, so what stays ticked is only ever what was ticked and not acted on yet; an Undo puts back what the act did, not the ticks ([decided 2026-11-27](../decisions/0276-every-act-unticks-what-it-acted-on.md)).
Each act is the write a session's own menu makes, given every key at once, so the bar and the menu cannot disagree about a pin or a tab; where the bar adds a toast with an Undo that the menu has not, Unfinished, it is because the bar's rows can leave the list (below):
- **Finished** is `finishSessions`, which a session's menu calls with one key: sessions no claude of the app's runs are marked finished in one write of `meta.json`, with one toast whose Undo makes them all unfinished and puts back each one's set-aside and needs-you marks and its tabs; one whose claude runs is asked to leave and marked finished at its exit, with its own toast, as alone; one with a tab starting is left out, as its menu's Finished is unavailable then.
- **Keep** takes every ticked session out of the review (§ The review) in one write, with one toast whose Undo puts each one's stamp back as it was, or none; it is offered outside the review too, to hold a session out before it would come up.
- **Set aside…** is the menu's own (`setAsideFromList`, [§ Status cues](status-cues.md#status-cues)) for every ticked session: the dialog, the marks in one write, and what `setAsideRunning` says for the claudes running in their tabs, with the toast every set aside raises, whose Undo puts each back as it was, its old mark or none, and its tabs.
  With several ticked the dialog has no line of where they stand and says their notes stay as they are ([decided 2026-11-05](../decisions/0170-set-aside-for-several-leaves-their-notes.md)); with one ticked it is that session's dialog, its note included, and the Undo puts the note back too.
- **Move to group** is the menu's list (`moveToGroupItems`) for every ticked session, in one write, or two for New group…, which makes the group with the first and moves the rest; unavailable when they are in more than one project, since a group belongs to one.
- **Stop** presses each ticked session's Stop session where its menu offers it as a stop, never as a force: a tab already stopping is left to its own force, one starting is skipped, as its menu refuses it, and one leaving for a close or a finish is turned back into a stop, as its menu's Stop session turns it.
- **Close tab** closes each ticked session's tab by its menu's Close tab, never forcing one already closing: cold tabs at once, with one toast whose Undo puts them all back, and running ones once claude has gone, each with its own Undo then, as alone.

Where every ticked row on show is finished, or with none ticked every row on show and at least one is on show, the bar has two acts instead; any other mix gets the ordinary acts, which the sessions not finished need:
- **Unfinished** makes every ticked session unfinished in one write, with one toast whose Undo marks them finished again in one write, as of the Undo, since main keeps no finish time once a session is unfinished; a finished row's own Unfinished button raises none, as before, since there one row leaves where the press was.
- **Delete…** asks once for every ticked session, as a row's Delete asks for one (`confirmAndDelete`, which both call), then moves each to the trash, hiding them all at once and reading the list again once every delete has answered; one that fails comes back, and the toast names it, or says how many.

Move to group and Stop raise no toast, as alone; a batch that finishes or closes running sessions raises one toast for those that were not running and one more for each running one as it goes.
An act that would do nothing for any ticked row is unavailable and says why in its tooltip: Finished while every ticked session has a tab starting, Close tab while none has a tab it can close now, Stop while none runs or each is stopping already.
Main takes each of these writes as a list (`finish`, `unfinish`, `markSetAside`, `clearSetAside`, `keep`, `unkeep`, `moveSessionsToGroup`), so a batch is one write of `meta.json` and one line of its audit log, not one per session.

## The review

The review is a moment to decide what the list has been carrying: the Review button, on a row under the sidebar's header, opens the list on two sets in bulk mode (§ Selecting several), and every act of the bar that decides a row takes it out, until Done, Esc, or nothing left to decide ends it.
Its count is the review in the switcher's scope, and at none, while the list does not show the review, the button is unavailable, saying so, since a review with nothing in it would end at once; while it does, a press ends it.
The count is worked out again whenever what it reads in the store changes, and an open review is drawn again whenever the list is, a session getting or losing a tab included; since a session crosses its days, or a keep stamp runs out, with nothing in the store moving, the count is looked at again at least once an hour on a timer, as a set-aside mark comes due, and an open review every minute with the list's order ([§ UI conventions](ui-conventions.md#ui-conventions)).

**Which sessions** (`review.ts`, pure): those with no tab and not finished, not set aside, and not kept within the last 30 days, in two sets, oldest activity first, each number of days counted in whole days from today's midnight ([decided 2026-11-25](../decisions/0255-the-review-counts-whole-days-from-midnight.md)):
- **Ready to finish**: every link settled, which today is every PR it links merged or closed, as the PR marks read what GitHub said (`prStatesOf`); at least one link, since a session that links nothing has nothing settled and would put every such session here.
  A PR GitHub has not answered for is not settled, nor any after a failed ask, which the marks show as no state either, nor any while `prStatus` is off and nothing is asked.
  While a session the review would look at links a PR, the set's heading says why it cannot answer, rather than standing empty as if nothing were ready, as any section reading what GitHub says does (§ Views with sections); one PR among answered ones that GitHub has not answered for leaves its session out without a word.
- **Untouched 30+ days**: last active before the day 30 days ago.
A session in both shows once, under Ready to finish.
A row reads as it does in Recent, its time and model led by its project in All and its group where it has one: its set's heading says why it is there, and its tooltip names its PRs with when they merged or closed ([decided 2026-11-12](../decisions/0218-a-review-row-reads-like-any-other-row.md)).

The conditions both sets share hold for every act that decides a row ([decided 2026-11-04](../decisions/0165-the-reviews-shared-conditions-hold-for-every-act.md)).
A session with a tab is work in hand, which its tab decides, so the review leaves it out whatever its PRs say.

**The review is queries in the query language** (`src/shared/query/`): `-is:working -is:finished -is:set-aside -kept:>=today-30d` shared, then `is:ready-to-finish` and `active:<today-30d` for its sets, read by the fields any query will use, so the review and a query typed by hand cannot disagree; the window answers the fields' questions from its store (`src/renderer/state/query-facts.ts`).
The review is a view the app ships, `bundled/views/review.jsonc` (§ Views with sections), its sets the sections, each with a name, its query and its order, and the view's own query the one they share; a session goes in the first section whose query holds, so any view with sections works the same way.
Its two numbers of days are written there and nowhere else, and `views` in `settings.json` changes them, a set by its id; Keep's words name no number of days, since the review's query says how long ([decided 2026-11-28](../decisions/0277-views-ship-as-files-and-are-changed-by-id.md)).
With the Review view switched off there is no set, so the Review button counts nothing and, outside an open review, is unavailable; a review open when it is switched off stays pressable, so a press ends it.

**Keep's stamp** is when a session was kept, in `meta.json` (`kept`), never an expiry: how long it holds is the review's own term, so it is worked out when read, nothing sweeps it, and a stamp past its days does nothing until its session is kept again or deleted, which takes it with the session's other marks.
Finishing leaves it, since a finished session is out of the review anyway.

**The list in review mode** draws the sets in place of the projects, each a heading with its count and its box over its rows, flat; the filter is set aside meanwhile — the query's row with its toggle and the count hidden, the filters shut, not applied, and the collapse-all button with them, since the sets do not fold — and comes back as it was, since the review is not a filter.
The folder part of "every link settled", no changes left in a folder only the session worked in, waits for links to folders: the app sees a session's changes through claude's file tools only, never through Bash, and a fork or a resume works in the same worktree, so which folder only one session worked in cannot be told; measured on 2026-11-04, every worktree the review's sessions had used was gone or clean, so it would have held none back.

## Recent

The session list lays its sessions out in one of two ways, switched on the row under the header, left of the Review button (`sessions/arrangement.ts`): Grouped, the Everything view, by project and group, and Recent, the Recent view, every session in the switcher's scope that passes the filter, flat, last worked on first (`SORTS.activity`), each row's line led by its group, and in All its project, as a review's row is (`whereOf`).
The list draws the view the switch names (`listViewOf`, `state/list-view.ts`; `listShape`, `sessions/shape.ts`): the sessions in scope its query holds, which the filter's count totals, then those that also meet what is typed, laid out by its `groupBy` and `sort`; the Finished switch says `is:finished` in place of the view's own query until views are picked from a menu.
The order catches up with what was worked on as Grouped's does ([§ UI conventions](ui-conventions.md#ui-conventions)), and compares times rather than the text main compares, since the ISO form is how Claude Code writes them today rather than a contract.

**One flat renderer**: Recent and the review draw through the same code, sections of flat rows (`drawFlat`, `FlatSection`), the review two under headings and Recent one without; what differs is data, which sessions, in what order, and whether a row's line says why it is there or its time.
The list's other groupings in the session-model design, such as by activity, are more producers of sections for it; project › group stays the tree it is.

**It is the panel's view**: Grouped and Recent are the sessions panel's two views, `grouped` and `recent`, kept as any panel's pick is, in the app's file beside the layout, with the layout entry's `view` where it starts ([§ Panel state](panels.md#panel-state)); the store's `arrangement` follows the pick ([decided 2026-11-04](../decisions/0157-grouped-and-recent-are-the-sessions-panels-views.md)).
The panel is bare, so the tree draws it no header and no switch: it draws its own, from the same builder as a list panel's (`viewButton`, `panels/view-switch.ts`), in words where a list's header has icons, and keeps a pick through its host (`PanelHost.pickView`).
Having no run, it is told when its pick changes without a mount (`viewChanged`), by an edit of its entry's `view` or by the app's file being read after it mounted, which a list shows from its next run instead; a pick kept on this machine wins over the entry's `view`, as any panel's does.

**It is not the review**: the arrangement is kept; the review is a moment over whichever is picked, not kept, and Done returns to it, so the two are apart in the store (`arrangement`, `reviewing`) rather than one slice of three values that would have to remember what Done goes back to.
While the review is open the switch is unavailable, saying the review keeps its own order.

**What holds across it**: the pick holds in every project, in All and in the finished view, where Recent lists the finished sessions flat, each row saying when it was finished, as there; switching keeps bulk mode and what is ticked, the rows on show being the same, only laid out otherwise.
There is no heading in Recent, so a run is ticked from a row's Select… and a Shift+press, and collapse-all is unavailable, saying Recent has nothing to fold; neither it nor a press on a tab unfolds anything in Recent, so the folds stay as they were for Grouped.
Where every session in scope is finished and no filter is on, Recent says so in place of its rows, as Grouped says it under each such project's heading.

**Pins are not floated in Recent** ([decided 2026-11-04](../decisions/0159-pins-are-not-floated-in-recent.md)), as the tab bar does not float them either ([§ Traps worth knowing](ui-conventions.md#traps-worth-knowing)).
The pin stays on the row, and the pinned filter finds them.

**The tab bar's names** land, in Recent, on the newest row drawn of that project, or of that group, and flash it ([decided 2026-11-04](../decisions/0163-tab-bar-names-land-on-the-newest-row-in-recent.md)).

## Views with sections

A view (`ViewDef`, `shared/views/view.ts`, pure) is an id, a name, a query every row it holds meets, its place among the views (`order`) and whether it is on; one without sections lays its rows out by `groupBy`, by project or flat, in the order `sort` names (`SORTS`, `shared/query/sorts.ts`), and one with sections has each section's order instead.
The app ships its views as files, one each in `bundled/views/`, read and checked by main as it starts (`viewsOf`, `src/main/views/bundled.ts`), a query that does not read included, and `views` in `settings.json` changes one by its id field by field, its sections by each one's id the same way, as `needsYou` changes a needs-you type ([§ Status cues](status-cues.md#status-cues)); main hands the views in force to the window, which asks for them before the list's first draw, since the list draws the view it shows ([decided 2026-11-28](../decisions/0277-views-ship-as-files-and-are-changed-by-id.md)); a save in Settings hands them over from its own answer, since main tells the window nothing of its own write.
Views of yours are `.jsonc` files in the config folder's `views/`, one view each, written as the app's are, read afresh with the settings and whenever that folder changes, and checked by the same rules by the fields in force (`withYourViews`): every view, yours and the app's, takes its place by its `order`, the app's at 10 to 50, and a file that does not parse or has a mistake, two sharing an id, or one with an id the app ships, which `views` in `settings.json` changes instead, is left out and named under Views in Settings and in the log ([decided 2026-11-28](../decisions/0279-views-of-yours-are-files-in-the-config-folder.md)).
The window draws the review, Now and any view a `session-view` panel names from them, and the session list Everything or Recent by its Grouped / Recent switch (§ Recent); a change to Everything or Recent through `views` shows in the list, while Finished is read, checked and listed in Settings, the Finished switch still standing for it.
A view with sections (`SectionedView`, `rules/sectioned-view.ts`) is its query and its sections in order, each a name, a query, an order and what its rows say under their title; a session goes in the first section whose query holds ([decided 2026-11-25](../decisions/0266-a-views-sections-are-the-reviews-sets-generalised.md)).
The review is one, its sets its sections, and Now another, so a section is data, never code of its own.
What a row says under its title is its section's (`RowLines`): `time`, its time, model and marks, as everywhere else; `state`, a line per state it is in (`rowStateLines`, the dot's lines with each reason bare and a PR by its number alone, then its set-aside mark), the first on the line under its title beside its marks, where its time goes elsewhere; `compact`, only where it sits, the rest in its tooltip.
Where a row lists its states or is compact, its time and model are only in its tooltip.
A section can fold (`folds`): a press on its heading folds or unfolds it, kept for as long as its panel is mounted, as a list panel's sections are; and it can leave marks off its rows (`hides`, `RowMark`), a list of what to hide so a mark added later shows, every action a hidden mark offers staying in the row's menu ([decided 2026-11-25](../decisions/0269-a-section-folds-and-says-which-marks-its-rows-leave-out.md)).
A section whose query reads what GitHub says of a PR, a term a field marks as answered by it (`readsPrStatus`: `pr.state:`, `is:ready-to-finish`, `pr:` with a role), says on its heading why it cannot answer while any session the view looks at links a PR: PR status off, the failed ask's reason, or, while GitHub has answered for none yet, that it is asking (`prStatusNote`), in the review and in a `session-view` panel alike ([decided 2026-11-28](../decisions/0278-a-section-reading-githubs-answer-says-why-it-cannot-answer.md)).
The review's sets and Recent do neither.
A row's left edge says it has a tab, on every surface, so a state's colour is its dot's alone ([decided 2026-11-25](../decisions/0268-a-rows-state-colour-is-its-dots-alone.md)).

## Now

Now (`bundled/views/now.jsonc`) is the view of what calls you and what is in hand, shown by a `session-view` panel ([§ The `session-view` type](panels.md#the-session-view-type)), over the sessions the switcher counts from (`switcherPool`: not finished, no delete under way).
Each session is in one section by whether it is its turn, the first in the order shown whose query holds; Running leaves out what asks, so what asks is always in Needs you ([decided 2026-11-25](../decisions/0265-nows-sections-say-whose-turn-it-is.md)):
- **Needs you**, `is:asking`: it asks for you now, by the rule its dot and the switcher's count follow; ordered by `strength`, and counted on the panel, hidden or folded too, since the count stands on its rail icon.
- **Running**, `is:running -is:asking`; ordered by project folder, then title.
- **Elsewhere**, `-project:current`, asking or running; asking first by `strength`, then running by project, each row compact and naming its project.
- **Not now**, set aside or with any reason; the set-aside first, soonest due first.

`project:current` is the project the panel shows: the switcher's in This project, every project in All ([decided 2026-11-25](../decisions/0267-the-project-on-show-is-a-query-term.md)), so in All Elsewhere holds nothing; a section can say it stands only while one project is on show (`inProject`), which Elsewhere does, since the query alone cannot tell "nothing elsewhere" from "no elsewhere".
In This project with no project on show, the other three sections say so and the panel counts nothing.
Every section folds, but for the three that say no project is on show, and its rows leave out the pin, the set-aside mark, the worktree mark and the siblings mark.
