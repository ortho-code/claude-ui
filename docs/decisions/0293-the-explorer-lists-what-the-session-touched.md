# The Explorer lists what the session touched

- **Date:** 2026-12-02
- **Area:** [The `explorer` type](../architecture/panels.md#the-explorer-type)
- **Partly replaced** by [0300](0300-the-explorer-looks-per-session.md) on 2026-12-02: the scope and Files only read are kept per session, the panel keeping the last pick a session starts from.

## Decision

The Explorer has a second scope, This session, beside Changed, picked from a menu of its own at the start of the row over its list, drawn as the question's is, and kept with the panel's questions.
It lists every file the session on show, or one of its subagents, read or changed with claude's file tools in a call that succeeded, as Claude Code records them in the transcripts, inside the project or outside it.
The files are grouped by the Explorer's checkouts, a file going to the deepest that holds it, then the session's scratchpad, the folder named `scratchpad` in a folder named for the session, then every other folder by path, a folder inside another listed as part of it.
A changed file wears Changed's letter: `A` for one the session created, `M` for one it found there, `D` for one no longer on disk; a file only read has no letter, on disk or not, reads quieter and ends in "read", and Files only read, a ticked item of the scope's menu under This session, leaves those out.
The rows carry no line counts.
The panel counts the files the session changed.
A press opens a file as a path the history names does: a checkout's file against the question a reader of that checkout already follows, else Since branched, any other file with its changes since the session's first edit ([0259](0259-a-file-outside-git-shows-its-changes-since-the-sessions-first-edit.md)).
The scope's menu, opened under This session, says at its top what it lists and that a change made through a shell command is not listed, and so does the note under the list while it lists nothing.
An Explorer with a `cwd` of its own lists the files of the session on show too, grouped by its own roots, and reads again when the session on show changes.

## Why

Files a session works on outside its repository, such as scratchpad files, plans and notes, have no place in Changed, and in a folder several sessions share, git cannot say which session changed a file; the transcript can, for what claude's file tools did.
A menu of its own keeps "which files" apart from Changed's "compared with what", and has room for the scopes still to come; it names only the scope on show, since only one is.
Line counts would need a diff per changed file on every read, and for a checkout's file they would not match its tab, which compares with the checkout's question.

## Turned down

- The scope as a fourth item of the question's menu: it mixes which files are listed with what they are compared with.
- The scopes as a two-button switch, Changed | This session, and a Read button beside it (built first, and turned down after a look on 2026-12-02): both scopes always in view, where only one can be on show, and the pills read as noise in a narrow row.
- Only the files written: files only read are often what a session's work rests on, and the button leaves them out for whoever wants that.
- Line counts since the session's first edit, as above.
- A fixed line under the row over the list for the shell caveat: it takes a line of the list for good.
- The shell caveat as the note under every list (built first, and turned down after a look on 2026-12-02): too much text, in the note's large type, for something said once.
- A group for one user's plans folder: the app cannot know such a folder, and it would impose one way of working.
