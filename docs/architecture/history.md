# In-session history

## In-session history

Claude's fullscreen renderer (`"tui": "fullscreen"`) draws on the terminal's alternate screen and scrolls itself, so the terminal keeps no scrollback of the conversation, and claude publishes neither where it is scrolled nor how tall the conversation is.
So nothing here can follow claude's own scrolling, and marking lines in the terminal's buffer — xterm markers placed as each request is sent, the first design — has no line to hold on to.
The app draws a history of its own instead, from the session's transcript, which holds every request and reply, outlives every restart, and keeps what a compaction took out of claude's own view.
The code is in `src/main/sessions/transcript.ts` (reading) and `src/renderer/panels/types/claude/history/` (the view, the bar and the loupe), and what hands the pane to it and back — the ways in, the keys, and the sentence it stands under for a cold tab — is the pane's, `src/renderer/panels/types/claude/pane.ts`.
The drawer it opens in is the terminal area's own (`src/renderer/panels/types/claude/drawer.ts`): its place over the pane, its slide, the scrim that dims claude and closes the drawer on a press, and its standing over the whole pane for a cold tab are the drawer's, and the history only says which of those it wants.
The Editor opens in the same drawer while it is not docked ([§ The `editor` type](panels.md#the-editor-type)): the two take turns, each closing when the other takes the drawer, the history then closing whether it stood for a cold tab or was open over a live one, and leaving the keys to the Editor, and the history stays laid out in it, out of sight, while the Editor is on show, so the bar can go on measuring it.
Closed by the Editor taking the drawer, the history keeps its place, and its next opening on that tab comes back there rather than at the end; a switch of tabs forgets it.
While the drawer is open with both to show, a rail on its left edge, drawn with a panel group's rail (`src/renderer/panels/rail.ts`), lists them, the history while the tab on show has a request, with the one on show lit and the Editor's count in its label: a press on it closes the drawer, giving the keys back to claude over a live tab, and a press on the other shows that one; each thing the drawer holds says how it is listed, opened and closed (`DrawerEntry`), and the rail joins the drawer only while it is shown.
Its head holds the drawer's Full screen button while it is in the drawer, as the Editor's does, and none while it is docked ([§ Full screen](panels.md#full-screen)).

### Opening it, and getting out

**The history opens only on purpose**: from the bar beside the terminal (a press, or the loupe), the arrow at the bar's foot, or Ctrl+Shift+↑ for your last request — every way in goes through one function, `openHistory` ([decided 2026-09-29](../decisions/0036-history-opens-only-on-purpose.md)).
The wheel over a running claude stays claude's, and scrolls claude's own view.
Inside, Ctrl+Shift+↑ and Ctrl+Shift+↓ step to the previous and next request, and ↓ past the last one goes back to live; previous and next measure from the request line, which is where a jump puts the view.
Both are caught on the window in the capture phase, before xterm, which would otherwise send them to claude; app shortcuts take Ctrl+Shift because a bare Ctrl+letter belongs to the terminal.

**It is a drawer from the bar**: it slides in from the right edge, beside the bar it was opened from, over about two-thirds of the pane — never narrower than 560px, and the whole pane when the pane is narrower than that ([decided 2026-09-29](../decisions/0035-history-is-a-drawer.md)).
Claude stays in view on the left, live and at its real size under a scrim that dims it; the terminal is never resized for it, so claude never redraws, and a click on the dimmed claude is the way back.
The press then goes on to claude as if no drawer had been there, so claude takes the keys, a link there opens and a selection starts, and a claude that follows the mouse is sent the press ([decided 2026-12-01](../decisions/0288-a-press-that-closes-the-drawer-goes-on-to-claude.md)).
The scrim hands on the press's mousedown itself (`passOn` in `drawer.ts`), since that has already gone to the scrim, and the pointer's moves over it, so a link in claude lights and is known before it is pressed: the app looks a file path up only once the pointer reaches it.
**Getting out is otherwise one labelled control**, "Back to live", in the history's head and always in view, with Esc as its key; the focus goes back to the terminal.

**Dock in its head puts it beside the tab's terminal instead** ([decided 2026-11-18](../decisions/0246-the-history-docks-beside-the-terminal.md)): a column inside the terminal area, after the terminals and before the bar, with a divider that drags its width (`src/renderer/panels/types/claude/history/dock.ts`), and Undock puts it back in the drawer, open.
Docked or not, and the column's width, are the window's (`UiState.history`), as the Editor's Dock is; until it is dragged the column takes about the drawer's width, and it shrinks with a narrower pane.
The pane decides where it goes (`placeHistory` in `pane.ts`): docked while it is open over the tab's terminal and Dock is on, a failed start's included, else the drawer; closed, it goes back to the drawer, where it stays laid out for the bar, and a move between the two keeps the request on show, since a move resets its scroll.
Docked, opening it leaves the keys where they were, so typing goes on; the bar and Ctrl+Shift+↑ and ↓ scroll it, ↓ past the last request leaves it open, the history does not take Esc, and "Back to live" becomes Close, which hides the column while Dock stays on, so the bar opens it docked again.
The terminal refits as the divider moves, as it does for every divider of the layout, through the terminal area's own size.
A cold tab has no terminal to dock beside, so its history stands over the pane as below, with no Dock in its head; resuming the tab closes it, and it opens docked the next time.
Docked, it is out of the drawer, and so off the drawer's rail.
The drawer covers the terminals and the docked column together (`.terminal-stage` in `pane.ts`), so a file opened while the history is docked slides in over both from the right, the side the default layout docks the Editor on, and the history is in view again when it closes.

The history is ONE view, for the active tab, rebuilt when the tab changes.
**Each tab keeps its own state**: leaving a tab with its history open remembers where — the request at the top and how far past it, or the end, where it keeps following what claude adds — and coming back reopens it there once it has been read again; a tab left live comes back live ([decided 2026-09-29](../decisions/0032-each-tab-keeps-its-history-place.md)).
Coming back shows the tab live until that read is done, since there is nothing to draw before it.
The memory lasts as long as the tab and the run, not across a restart, and it is kept per session, so a `/clear`, which starts a new session in the same tab, closes the history.
It is kept laid out beneath the live terminal — hidden by visibility, never display — because the bar beside it places its marks from the history's measured heights, and a node with `display: none` measures as nothing.
Its width is the drawer's over a live tab and the whole pane's on a cold one, so it re-measures the marks whenever its own size changes, since every width rewraps the replies.

**It is drawn in slices**, with the window free between them, since it is drawn on every switch to a tab, open or not ([decided 2026-09-29](../decisions/0033-history-drawn-in-slices.md)).
First the newest exchanges, up to 12 ms of work, which is where the history opens and what Ctrl+Shift+↑ goes to; then the rest from the oldest up, a slice at a time, each put in just above that newest part, so each one lays out only itself and what sits below it.
No slice holds the window much past 90 ms, and the longest session is whole after about 2 s; the bar measures at most every 250 ms meanwhile, since it measures the whole list each time.
Coming back to a tab left open further back than the newest slice reopens it once its slice is in.

**A tab with no claude behind it** that is on screen, the one restored at launch or one refused a start, shows the pane's sentence — "“…” isn't running." — with a Resume button, which starts it as a click on its tab does, and a Show history button.
The history then stands under the same sentence, one function for both, with Resume and Close; there is no "Back to live", since there is no live view.
With the folder gone, Resume is unavailable with the reason, and Show history still works, since reading a session whose folder has gone is exactly when you want it.
The bar is out of sight on that sentence, and while a tab is starting, and comes with Show history, since until then there is nothing for it to scroll ([decided 2026-09-29](../decisions/0031-cold-tab-history-on-request.md)).
It is hidden by visibility, keeping its column, so the terminal's width does not change when the tab starts and claude is not redrawn.
A stopped tab still drops you to the empty screen; reopening it resumes claude, and the history is then on the bar.

### What counts as a request

A typed prompt, one with a pasted image, one sent while a tool ran, one queued while claude was working — a `queued_command` attachment, which is not a user record at all — a slash command claude answered, and a command claude ran itself, such as `/model` or `/compact`.
Not a request: tool results, meta records (a skill's expanded body, a message from another session, a subagent's hand-back), compaction summaries, interruptions, and Claude Code's own tag-wrapped plumbing (a local command's output, a reminder, a task notification, `!` bash mode), whether it comes as a user record or queued while claude worked — the queued ones were missed at first, and drew 253 task notifications as requests.
A subagent's hand-back is queued too, marked meta on its attachment and wrapped in a tag with an attribute (`<agent-message from="…">`), which the plumbing rule at first did not take for a tag: 149 of them, in 41 of 445 transcripts, showed as requests until a queued record was held to its meta mark as a user record is, and a tag to its name whatever attributes follow.
Its report is drawn in the reply instead, where it came back (§ What it looks like).
The rule was taken from a scan of 312 transcripts, and the numbers below are from them.

**A command claude runs itself counts at once; one sent to the model, once claude answers it** ([decided 2026-10-22](../decisions/0106-slash-commands-in-the-history.md)).
A command claude runs itself, such as `/model`, `/compact`, `/clear` or `/rename`, is something you did, though nothing answers it, so it stands with no reply under it.
Claude writes it with the command's name first ([§ Reading sessions](sessions.md#reading-sessions)), as a user record or, for some, as a `local_command` system record: 164 and 135 on one machine (2026-10-22), most of the second `/rename`.
Where Claude wrote the line as typed text just before, as it does `/compact` before compacting (37 of 74 there), the command is that same request and is not shown twice.
Claude's reply goes on under the request it is answering, so a `/rename` or a `/login` run in the middle of a turn takes none of it; a command claude ran itself takes only Claude Code's own `<synthetic>` line, such as the one saying no response was requested.
A reply that goes on under a request before the last sends that request to the window again, as a rewind does (`changedFrom`), since a read otherwise sends again only the last one.
A command sent to the model, such as `/review` or `/learn`, waits for an assistant record, across reads of a file claude is still writing, and is dropped if the user sends something else first.

**A transcript is a tree, and it keeps abandoned attempts.**
Stopping claude and sending again, or editing and resending, leaves the first attempt in the file beside the second, both hanging off the same parent record.
The history shows it, dimmed and marked "sent again", rather than hiding it, so a stopped attempt's partial reply and a pin on it stay; 268 of them in a later scan, of 353 transcripts, which the numbers for rewinds and records written twice come from too.
**Claude's rewind leaves the requests it went back past** in the file too: a later request hangs off the same parent as one further back, and every request in between follows on from that one.
All of them are marked "rewound" and dimmed the same way, since claude's conversation no longer has any of them; 59 requests in 2 sessions, in one of which the request after the rewind says "I rewinded, but one too many".
A same-parent request further back that the ones since do not all follow on from is left unmarked, rather than guessed at: there were 304 such at first, and all but those 2 rewinds turned out to be records Claude Code writes twice (see Reading a transcript).

The session list's first prompt is read by the same rule as a request, except for slash commands: a command claude ran itself is a request in the history but no prompt to name a session by, since it says nothing of what the session is for, and a command sent to the model is a first prompt at once, where the history waits for its answer.

### Reading a transcript

The first read of a session is whole, and every later one reads on from a byte offset; the largest transcript here, 50 MB, reads whole in about 0.3 s and reads on in under a millisecond.
The whole read goes in 4 MB pieces with the main process handed back between them, so it holds the main process, and every terminal's output with it, for at most about 40 ms at a time; measured, so no worker is needed.
The partial last line is kept as bytes rather than text, because a read can end inside a multi-byte character; a newline byte never occurs inside one, so cutting at the last newline leaves whole characters on both sides.
A file shorter than what was already read is read again from the start as a new generation, which tells the window that nothing it holds is still good.
Only the last exchange ever changes — claude's reply to it grows — so each read hands back the caller's last exchange again with everything after it, and the window redraws only those.
A rewind is the one exception: it marks requests the window already holds, so that read hands them back again from the first it went back past.
The window reads on `sessions:changed` and on the active session's status events.

**Claude Code writes records twice.**
After a compaction it writes much of the conversation into the file a second time under the same uuids, with only bookkeeping changed (git branch, version, prompt id; the message itself in 3 of 6,490 copies, in 8 transcripts).
Folded as they came, those copies drew 302 requests, and 763 of claude's messages, twice, and a pin on one lit both.
The reader folds each uuid once and keeps the first copy.

### What it looks like

**Like claude's own view of the session**, because the history is a look back at that same view: the terminal's background, face and text colour — one token, `--terminal-fg`, which xterm reads back as well — and its tight line height; your request as claude echoes it, `> …` on a tinted band, with its number, time and marks on a line of their own under it, at the band's end, so the request has the whole band at any width; and each of claude's messages, and each tool call, behind the dot claude marks them with.
**A step smaller than the terminal**, 12px against 13px, on purpose: the browser draws the same face heavier than xterm's character grid does, and at the terminal's own size the history read louder than claude beside it ([decided 2026-09-29](../decisions/0034-history-in-claudes-face.md)).
The `>` stands in the same gutter as claude's dots, centred where they are, so a request's text starts where a message's does, and its later lines start under its first line's text, as claude indents them.
So the reader keeps a reply as `parts`, in the order claude wrote them: every message its own part, every tool call a one-line part where it came ([decided 2026-09-29](../decisions/0041-reply-kept-as-parts.md)).
A tool call is drawn as claude draws one, a green dot, the tool's name in bold and what it acted on in grey.
Where it reads or changes one file by an absolute path (Read, Edit, Write, MultiEdit, NotebookEdit), what it acted on is a link that opens that file in the Editor as a preview (`ReplyPart.file`, kept whole where the line is cut), which Pin in its tab's menu keeps ([The `editor` type](panels.md#the-editor-type)).
It takes no double click, as a row of the Explorer does: with the Editor in the drawer, the first press shows it where the history was, so a second never reaches the link.
**A run of tool calls between two of claude's messages is folded to one line**, as claude folds them — "Ran 4 shell commands, read 1 file", with a chevron — which opens into the calls; it stays open or closed while claude's reply grows.
That is a fold in place.
A lone call stays its own line, since its line says more than a count of one.
An edit (Edit, Write, MultiEdit, NotebookEdit) folds with the rest, where claude shows each apart but for its own memory and scratch files, and the line counts the files changed, so a change still shows without a line each, and which files once the run is opened ([decided 2026-10-21](../decisions/0097-edits-fold-with-tool-calls.md)).
The line uses claude's words where they are known ("ran N shell commands", "read N files") and plain ones otherwise ("changed N files").
A phrase about files counts each file once, told apart by what the call acted on as its line shows it, since in half the runs with an edit (5,400 of 10,925) a file is changed more than once; a shell command run twice still counts twice.
That line is cut at 120 characters, so two longer paths alike up to the cut count as one file.
**A subagent's report is folded to one line too**, "claim-checker reported", where it came back in the reply, and it ends a run as a message does; it opens into the report as markdown, drawn by the same rules as claude's messages.
Where it came back is not always beside the Agent call that started it: of the 151 reports on the machine this was written on, 57 follow their call, 42 follow another report, from agents started side by side, 50 follow some other tool call claude made meanwhile, and 2 open a reply; a few came back after a new request, and sit in that request's reply.
Folded, since a report runs to several kilobytes (0.5 to 21 KB as drawn, about 5 KB in the middle) and open it would outweigh claude's own reply.
The report is cut from the frame Claude Code hands it back in, a preface ending in "The report follows:" and then the report with every line indented two spaces, the same in all 151; a report without that line is shown whole rather than cut where the frame is guessed to end.
A note Claude Code puts on a report itself, that it "matched instruction-shaped pattern(s)", stays, since it is about that report, and so do the tags it escapes as `<\`.
The agent's name is in every one of those records written by claude 2.1.286 or later, and in none written before; a report without it reads "A subagent reported", rather than having its name traced back through the Agent call's result.
A report has no star: pinning one waits for a list of pins across sessions, which is what would make a pinned report worth having.
The dot is drawn in CSS rather than claude's `⏺` glyph, since the app draws no mark from a font.
**A line break in claude's text, or in a subagent's report, is a line break**, as it is in the request above it, which keeps its own with `white-space: pre-wrap`.
CommonMark's default joins the lines of a paragraph, which suits prose wrapped at a fixed width and ran a reply written a sentence to a line into one block, so the markdown is rendered with `breaks: true`: a line break inside a paragraph, a list item or a quote becomes a `<br>`, and `#` headings, code blocks and tables come out as they did.
A `<br>` in the markup rather than `white-space: pre-line` on the message, since a stylesheet cannot tell a line break in the text from the newlines markdown-it writes between tags, which `pre-line` turns into blank lines.
Code is told apart by colour and by place: inline in the accent, a block on a panel of its own, a step lighter than the history and scrolled sideways rather than wrapped.
A quote keeps a rule down its side, in the accent's muted tint, with its words in italics, and a block has none ([decided 2026-09-29](../decisions/0030-code-block-without-a-rule.md)).
The history has no scrollbar of its own: the bar beside it is its scrollbar.

### Pins

A request and each of claude's messages can be pinned.
Each star stands in the gutter, in place of the mark there: the request's where its `>` is, a message's where claude's dot is.
Both show on hover and always once pinned, and what is pinned has an accent line in the margin beside it, as its mark on the bar is in the accent ([decided 2026-09-29](../decisions/0039-pin-star-in-the-gutter.md)).
On the bar a pinned reply is in the accent as a pinned request is, and in the loupe it carries the star.
What is shown is a labelled switch in the head, `All 54 · Pinned 3`, in the filters' pill ([decided 2026-09-29](../decisions/0040-pinned-filter-is-a-labelled-switch.md)); the count is of pins, and Pinned shows every exchange holding one.

A request is pinned by its record's uuid, and a message by its assistant record's uuid and its place among that record's messages; a fork copies uuids, so a pin shows in both siblings.
Each pin keeps its kind, the session it was made in, the opening of the text and its time, so a list of every pin can be drawn from `meta.json` alone.
They are stored as `historyPins`; request pins made before messages could be pinned were stored as `requestPins`, which is still read, and written back as `historyPins` the next time `meta.json` is saved.
Deleting a session leaves its pins: a sibling may still carry the request, and telling which pins nothing opens any more takes every transcript read, which is a job for a list of every pin rather than for a delete.

### An older copy

**A session with an older copy of its transcript ([§ Superseded copies](sessions.md#superseded-copies)) can show that copy in its history, read-only** ([decided 2026-11-24](../decisions/0254-an-older-copy-is-read-in-the-history.md)).
A switch in the head, `Current · Older copy, Mon 23 Nov, 14:35 · 67 not in current`, beside All · Pinned, is there only while the session has one, a pill per copy.
On a copy, a line under the head says it is read-only and that Claude Code deletes it later, the requests the current transcript lacks are edged in the waiting ink, and the pin stars are gone from its list, so nothing in it can be pinned or unpinned; a pin made on the current transcript still marks the same request in the copy on the bar, in the loupe and under Pinned, since a copy shares its records' ids.
Main reads the copy by its stamp, all digits or nothing, as it reads a transcript, and hands back with it the ids of its requests the current transcript lacks (`readCopy`, `notInCurrent`).
The view reads the copy from its start, as it does another session's, and a copy deleted while it is on show gives way to the transcript.
A tab comes back on its transcript, whichever was on show when it was left, since a copy is something to look into, not where a tab is left.

A press on the row's mark of an older copy reads the newest in the session's history, through the `openOlderCopy` ask: the session's tab, opened without starting claude when it has none, as one restored at launch is, and the history over it, standing in for it, or over a live claude.
In the finished view the mark only says what the copy holds and a press on it opens nothing, as a press on a finished row does not, so reading the copy of a finished session starts with Reopen ([decided 2026-11-24](../decisions/0254-an-older-copy-is-read-in-the-history.md)).

### A reply is untrusted text

Claude quotes web pages, files and tool output, so a reply is rendered with raw HTML off (`markdown-it`, `html: false`): markup in it is shown as text ([decided 2026-09-29](../decisions/0038-markdown-it-with-html-off.md)).
Its link check refuses `javascript:`, `vbscript:`, `file:` and `data:` links, bare URLs included, and images are not rendered, since the CSP would refuse a remote one and leave a broken icon.
Every link click, middle-click included, goes to `shell:openExternal`, except a link to a file, a path with no scheme, which opens in the Editor as one claude sends in the terminal does ([§ The `terminal` type](panels.md#the-terminal-type)); main refuses any navigation of the window besides (see Processes), and the CSP is the last layer.

### The bar and the loupe

The bar at the terminal area's edge is the history's scrollbar, there while claude is live or its history is open: a tick across it per request, a thin bar down its middle per reply — a shape apart, not only a shade — pins in the accent, a request sent again dimmer, the last request in white, and, while the history is open, a band for where you are in it, with the marks inside it lit as the loupe's entry is, a step dimmer so that one stays the brightest ([decided 2026-09-29](../decisions/0028-bar-lights-marks-in-band.md)).
There is no band while live: the wheel scrolls claude's own view there, and where claude is scrolled is not something the app can know, so any band would be a guess.
It is a column of its own rather than an overlay, so it never covers claude's text; the terminal is that much narrower, and the fit hands the pty the new width.
**Pointed at, it is drawn wider**, 24px against the column's 14, so it is easier to stay on; it stays wide while the loupe is open or a press is held.
The extra width lies over the terminal's edge, as the loupe does, and the column itself never changes: a wider column on hover would narrow the terminal and make claude redraw every time.
**A request is a target of about 9px** around its tick — 4px above, 5px below — where it was about 5 and hard to hit, and its tick is drawn a pixel taller; its reply has the rest, down to the next request, and two requests closer than that split the room between them.

**Pressing on it is a scrollbar's**: the view goes to that point at once, opening the history if it is closed, and follows the pointer until the button is let go; pressed on the band, it holds the band where it was taken instead of jumping, as a thumb ([decided 2026-09-29](../decisions/0029-bar-press-is-a-scrollbar.md)).
It follows the pointer anywhere on the window until the button is let go, since a hand's drag drifts sideways off a 14px bar, and from any pointer, since WSLg sends a held button's moves as another one (see Traps).
It is the rough way to a place, and the loupe the exact one: the loupe hides while the button is down and is back when you let go, and a click on its row, or Enter, opens that entry.
Neither the bar nor the loupe takes the focus, so the terminal or the history keeps the keys ([decided 2026-09-29](../decisions/0027-bar-and-loupe-take-no-focus.md)).

Hovering it opens the loupe, the entries around the pointer in words, and the wheel steps it one entry per notch, a trackpad one per 30px.
That is the answer to the hard requirement, that one exact request or reply be reachable in a session of hundreds: at 821 requests the bar has under a pixel per entry, so the pointer alone picks roughly ([decided 2026-09-29](../decisions/0037-loupe-for-exact-entries.md)).
The loupe stays on an entry once the wheel has stepped until the pointer really moves, and keeps it when the pointer crosses into the loupe, so reaching for it does not undo the choice.
It takes the arrows, Enter and Esc only while the pointer is inside it or the history has the pane: with the pointer merely resting on the bar, the live terminal has the focus, and a prompt typed with the pointer parked there must still reach claude.
