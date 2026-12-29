# The window

## The window's own chrome — built, and currently switched off

**The app uses the system's window frame today.**
What follows is a complete alternative that exists in the code behind a single flag, `OWN_CHROME` in `src/main/window/chrome.ts`, and is turned off.

It works, and it was turned off for one reason: dragging the window is visibly steppy.
The gesture is the app's own, so every move is a round trip to the compositor, and it cannot be made smooth — handing the drag back to the compositor is smooth, but brings a double-click-to-maximize that draws the window offset from where it hit-tests and cannot be suppressed.
That trade was not worth it in daily use.

Both paths are live rather than one being dead code: macOS has always run the system-chrome side of every branch below, because a frameless window there would have no traffic lights.
So this describes what turning the flag back on gives, and why each piece is hand-built rather than borrowed from the OS.

With it on, the window is frameless and the app draws its own title bar: a strip across the top carrying the app mark, the version, and the minimize / maximize / close buttons.
macOS is deliberately excluded and keeps its native frame — a Mac window without its traffic lights is one you cannot close, and the variant that would replace them (`titleBarStyle: 'hiddenInset'`, with the sidebar header inset beneath the lights) is not built while nobody can look at a Mac to judge it.
One flag decides all of it, so the two never disagree: the frame, the buttons, the drag and the resize handles all hang off it.

Everything the OS would have done for that window, the app does itself, and each piece exists because the compositor's own version is unusable here rather than as a matter of taste.

**Maximize is `setBounds`, never `maximize()`.**
The native call paints a frameless window offset from where it hit-tests, so its controls are drawn in one place and clickable in another.
The app therefore never enters the native maximized state and keeps the flag itself.
The rectangle to fill cannot simply be the display's work area, because under WSLg nothing publishes one that accounts for the Windows taskbar — so the app asks the window manager the only way it answers, by maximizing a window nobody sees and reading the result back.
That answer belongs to whichever display the window manager chose, so it is remembered per display and asked again when an unmeasured one turns up.

**Every edge and corner is a handle the app draws.**
Chromium leaves a 4px resize margin on three sides and none at the top, so the top edge could not be resized at all and the other three were a hard target; eight handles at 6px, and 12px at the corners, make them uniform.
They clamp to the same minimum size the window enforces, which is one constant rather than two.

**Dragging the window is the app's too, and it stutters.**
That is a chosen trade, not an oversight.
Handing the drag back to the compositor — a drag region — is smooth, but it brings a double-click-to-maximize that uses the native maximize above, and that cannot be suppressed or intercepted: the decision is made on the first mousedown, and every route around it either deadlocks the window or leaves it drawing offset.
So the choice is a drag that steps and lands correctly, or a maximized window whose buttons are not where they appear — and since neither is good, the flag is off and the system draws the frame instead.
The gesture itself is one helper shared by moving and by all eight resize handles: it measures in screen coordinates, because the window moves under the pointer; it reports the total offset from where it began rather than per-move deltas, which would each be measured against the previous move's result; it starts only after a few pixels of travel, so a plain click on the bar of a maximized window does not restore it; and it sends at most one change per animation frame.

Two smaller things follow from having no OS title bar.
The version, the "dev" marker and a run from source's branch live in the app's bar, because the window title was the only place they were shown.
And WSLg's window manager wraps every window in a 32px invisible frame of its own, which offers a resize affordance it does not honour — nothing in the app can remove it.

## Reopening the way you left it

Two things are restored on launch, and each has one rule worth knowing.

The **window's** size and position are stored as the unmaximized rectangle plus a maximized flag, and are checked against the displays that exist at launch rather than replayed blind: the size is a preference and survives a monitor going away (clamped to the screen it opens on), while the position is dropped whole once it no longer lands somewhere reachable — including a window with only a sliver on screen, or one whose title bar sits above the top edge and could not be dragged back.
The geometry decision is a pure function, so those cases are tested rather than reproduced by hand.

The **sidebar's** view — the query as typed, folded projects, groups and parents' children, scroll offset — is one object written as a whole (its width belongs to the layout tree now; see Panel state), on a debounce, and only when a snapshot differs from the last one stored; renders happen constantly for reasons that have nothing to do with the view.
The tab bar's fold is the tabs plugin's, in its own data, and `view-saving.ts` writes the `tabBarExpanded` it read back as it was, for an older build, beside the sidebar's part ( and `sessions/stored-view.ts`) and `view-saving.ts` putting them together.
**The query field is the filter** ([decided 2026-11-25](../decisions/0256-the-query-field-is-the-filter.md)), always on screen on a row of its own under the list's row, with the filter's toggle at its end ([decided 2026-11-25](../decisions/0271-the-query-field-stands-on-a-row-of-its-own.md)), its free words each matched in one of a session's texts ([decided 2026-11-25](../decisions/0257-free-words-are-matched-each-on-its-own.md)): the pills and date presets write their terms into it, and a pill shows on while its term is in every part of the query, so it is ANDed with all of it; pressing one adds its term to every part, or takes it out of every part, since without parentheses that is how AND reaches past an OR (`src/shared/query/edit.ts`); on a query that does not read, a press adds its term at the end and takes nothing out.
The finished sessions are a view of their own, Finished, picked from the view menu as any other ([decided 2026-11-28](../decisions/0282-finished-is-a-view-not-a-switch.md)).
The list filters by the query the field reads (`filterQuery` in `src/renderer/state/filter-query.ts`); while the field does not read, the last query that did stays in force, so a term half typed does not empty the list, and a launch forgets the last one before it puts back the stored query, so a stored query that does not read shows nothing until it does ([decided 2026-11-25](../decisions/0258-a-query-that-does-not-read-keeps-the-last-result.md)).
The toggle at the field's end opens the filters beside the session list ([decided 2026-11-25](../decisions/0272-the-filters-open-beside-the-list.md)): the pills in words under the facets they ask about, the date presets with the calendar, and at their foot the query's help, folded until you unfold it and kept as you leave it, a card of the syntax and every field with its values, drawn from the fields' list as it stands when the filters open, the needs-you categories and types as `needsYou` changes them included, each value a button that adds its term as a pill does, and a link to the guide's page on queries (`query-help.ts`).
They open in a side popover (`ui/side-popover.ts`): a wide surface beside the panel that asked for it, toward the side with room, over the panel there, or over that panel itself when neither side has room for it, as when the panel fills the window, holding whatever its opener gives it, so a page of the guide could be one more kind of content.
They close only deliberately, by the toggle, their × or Esc, since they are something to work from while typing in the field or reading the list beside them; a change of the window's size moves them rather than closing them, and showing what is ticked shuts them, as it sets the filter aside.
One side popover is open at a time, since they open at the same place: opening the view card ([§ Recent](session-list.md#recent)) shuts the filters, and opening the filters shuts the card.
Meanwhile each term that does not read is underlined, why is under the field, and the list is dimmed, since it shows what the field no longer says (`query-problems.ts`); an input cannot style part of its text, so the underline is drawn on a copy of the text laid over the field, scrolled with it.
A query that asks about the tabs, claude's status or what needs you draws the list again when those change, which the list is otherwise not told of (`queryReads`).
A date preset writes a term counted in whole days from today's midnight (`active:>=today-7d`, today and the 7 days before), so it still means the same days after a restart; a custom range writes its days.
A term counted from today moves at midnight with nothing in the store changing, and the list catches up within the minute, as its order does.
A filter stored before the query field is read once as a query, its search, pills and date preset written as their terms (`queryFromStoredFilter` in `src/shared/query/stored-filter.ts`), and the next write drops the old fields.
The filter stays on when the filters shut, and the toggle carries an accent whenever anything is on ([decided 2026-09-23](../decisions/0011-closing-the-filter-panel-keeps-the-filter.md)).
Whether the filters are open is not kept: a launch starts with them shut, the query in the field ([decided 2026-11-25](../decisions/0271-the-query-field-stands-on-a-row-of-its-own.md)).
The count and Clear sit on a line under the field while a filter is on, whether the filters are open or shut.
While the filters are open, Clear and close beside Clear empties the filter and shuts them in one press, so ending a filter is not two; with them shut there is nothing to close, so the line keeps only Clear ([decided 2026-11-12](../decisions/0219-clear-and-close-ends-the-filter-in-one-press.md)).
The count's total is the set the matches were taken from: the same project scope and the same view before the other filters, so the count only ever compares a set with part of itself.
The view's own query picks that set, so in Finished the total is the finished sessions, and in Unfinished as the app ships it the number the switcher shows.

Folds come in two states, and they are deliberately separate.
Filtering opens the whole tree so a match inside a folded section is never hidden, and folding from there is a way through the results — shut a project you have already been through — rather than a statement about how the sidebar should look.
So those folds apply only while a filter is on and are dropped the moment you change it, by any route: a character typed or deleted, a pill, a date preset or the calendar, Clear, Clear and close.
A change drops them as well as an end, because new results can sit in a section folded for the old ones; a fold kept across changes could hide a match without saying so.
Collapse-all and a project's group jump act on them as they act on the folds you made without a filter.
Both states are stored, because the filter itself is restored, and coming back to the same results without the same view is the thing remembering the view is meant to prevent.

A **group** is a sub-section inside one project, drawn from the grouping in force, your own groups of the plugin `claude-ui/groups` by default ([§ The groups drawn](session-list.md#the-groups-drawn)); making, renaming, deleting and moving one are that plugin's.
An empty group keeps its heading, which is how a new one is seen, except under a filter, which drops groups with nothing matching; a group made empty then is announced in a toast instead, since there is nothing on screen to jump to.

The nested shape (projects, their groups in order, then the sessions in no group, with what the view floats first inside whichever section it lands in) is computed by a pure function in the renderer's `rules/session-list.ts` (`buildProjectTree`), so the ordering rules are unit-tested without a DOM.
A session started from a group's "+" is filed by the ordinary membership write, before its tab is built, so its row's first paint is already inside the group — there is no second, provisional membership anywhere, because the session has its real id from the start.

## The language

The app formats times and dates in the language the `locale` setting names, a BCP 47 tag such as `en-GB`, or in the system's while it is `""`, the default ([decided 2026-10-29](../decisions/0137-a-language-setting-for-times-and-dates.md)).
A tag is checked with `Intl.getCanonicalLocales` and kept in its usual case, so `C`, or `en_GB` as a `LANG` spells it, is refused as no tag.
There is no time zone setting: the app keeps to the machine's zone, as everything else running on it does.
The app's own words stay English whatever the language, but every moment it gives in full is the language's, in one format, its day and its time to the minute (`momentLabel`): "Tue 3 Nov, 09:00" in en-GB, "Tue, Nov 3, 9:00 AM" in en-US, "di 3 nov, 09:00" in nl-NL, with the year only for a moment in another year ([decided 2026-11-12](../decisions/0216-every-moment-in-one-format-from-the-language.md)).
That is a time's tooltip, a needs-you line's moment, and a plugin's words for one through `look`, such as the set-aside plugin's mark and dialog, alike.

**A time field follows it from the next launch, everything else at once** ([decided 2026-10-29](../decisions/0142-a-time-field-follows-the-language-from-the-next-launch.md)).
Chromium fixes a time field's format per renderer process, from the language the process starts with, so main starts the window's renderer with `--lang=<tag>` (`rendererArguments`, through `additionalArguments`), read afresh for each window, so one opened again on macOS follows a change too.
Measured on Electron 43.2.0 in a minimal app (2026-10-29): a window made with `--lang=en-GB` in its `additionalArguments` showed `14:15` in its time field, one with `en-US` AM/PM, each window by its own renderer, while `navigator.language` and a bare `toLocaleString` stayed the system's.
None of these changed the field at runtime: `lang` on the field or the page, the DevTools locale override (which changed `toLocaleString` only), the switch added then a reload, a new window or a fresh renderer, and `LANG` set together with the switch in main, then a new window or a fresh renderer.
So everything the app formats itself names the language rather than taking the window's default (`src/renderer/ui/locale.ts`): a moment in full (`momentInLanguage`), which `moments.ts` draws again in a time's tooltip as soon as the language changes, and a list panel's line under a failed run, which the panel draws again too.
The calendars take their first weekday from it (`Intl.Locale(tag).getWeekInfo()`, which Chromium has and the renderer's ES2022 lib does not type yet), Monday for en-GB and nl-NL and Sunday for en-US, and an open one turns to the new first day; with the system's language read as en-US the calendars start on Sunday.
`localeCompare` is left without a language: in the window it orders ISO times, and in main folder names, neither of which the setting is about.

## Links

Every link the window opens, a plugin's link in a menu, a link in a terminal or the history, a panel's row, goes to main, which opens http(s) links only (`src/main/platform/links.ts`), except a link to a file in a session tab's terminal or its history, which opens in the Editor ([§ The `terminal` type](panels.md#the-terminal-type)), and a list panel's link that is no web address, which the window drops.
**Under WSL main hands a link to Windows' own handler for it**, `rundll32.exe url.dll,FileProtocolHandler`, the call `xdg-open` makes there too (xdg-utils 1.2.1), but made by the app, so that a call Windows does not take fails where the app can see it ([decided 2026-11-13](../decisions/0221-links-open-through-windows-under-wsl.md)).
Elsewhere it uses Electron's `shell.openExternal`.
**A link that could not be handed on says so**: main logs it, and the window shows "Couldn't open <link>: <why>" in a toast.
What can be seen is narrow: under WSL that Windows could not be reached, or did not answer within 3 s, since rundll32.exe gives no exit code for whether the browser took the link; elsewhere only that `xdg-open` could not be started, since Electron resolves once it has started, without waiting for it (Electron 43.2.0's source, and probed 2026-11-13: resolved after 9 ms with no browser to open).

## What a window can connect to

A window connects to the hosts a page shown in the Editor may load from, to where Chromium fetches a spelling dictionary, and to this machine itself, and nowhere else (`src/main/window/network.ts`, [decided 2026-12-29](../decisions/0426-the-windows-connect-only-where-a-page-may-load-from.md)).
The content security policies refuse requests, but have no say over WebRTC, so each window's WebRTC is kept to what goes through the session's proxy (`keepWebRtcIn`, set with the window's other locks in `lockToApp`), and that proxy is a script that leads to a port nothing answers at, but for the hosts let past.
It is in force before the main window is made (`closeNetwork`, in `createWindow`).
`frameFor` lets a page's hosts past before it answers with the page's address (`letPast`); each is reached the way the system goes there, asked again each time a page is opened, and stays let past until the app closes.
A session of its own, left at the system's settings, is what knows that way, since the windows' session no longer does.
Node's own requests, those of a plugin's scripts and main code among them, go by none of this.
Tried on Electron 43.2.0 (2026-12-29): with it a listener on the machine's own network address got nothing over UDP or TCP, where it got packets over both without it, the scripts, stylesheet and font of the artifacts plugin's hosts loaded, directly and through a stand-in for the system's proxy, and WebRTC over TCP still reached a listener on `127.0.0.1`, which Chromium never sends through a proxy.
