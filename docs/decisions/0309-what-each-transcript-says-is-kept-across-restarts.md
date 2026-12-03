# What each transcript says is kept across restarts

- **Date:** 2026-12-03
- **Area:** [Reading sessions](../architecture/sessions.md#reading-sessions)

## Decision

What the app reads from each session's transcript is kept in a file in the app's cache folder, `session-reads.json` under `$XDG_CACHE_HOME/claude-ui`, else `~/.cache/claude-ui`, on Linux and `~/Library/Caches/claude-ui` on macOS, by the transcript's path, with the file's mtime and size at the time.
A launch takes a transcript's read from there while its mtime and size are unchanged, and reads only the others.
What only the disk or git can say, such as the repository a session is in, its worktree, the checkouts it changed files in and whether its folder is still there, is not kept: it is asked again at every launch, as before.
The file holds the reads of one build of the code the main process runs, named by a hash of all of it, and a launch of any other build reads every transcript again; a renderer that changes alone keeps it.
It is written whole after a listing that read or dropped a transcript, at most once a minute; a write still waiting at a quit is lost, and the next launch reads those transcripts again.
A transcript a listing did not find is dropped from it, except in a project folder that could not be listed then, or when the projects could not be listed at all.

## Why

Reading every transcript took 45 s for about 900 of them (4.3 GB, measured 2026-12-03), nearly all of it parsing, and a launch did it every time although most transcripts had not changed since the last.
The kept reads came to 4 MB, read back in milliseconds.
It is not a second copy of what Claude Code keeps: it is what the app made of the transcripts, rebuilt from them whenever it is missing, unreadable, out of date or from another build, an entry that is not a read included, so deleting it loses nothing and Claude Code's files stay the only source.
A hash of all the code the main process runs covers every module that reading a transcript can reach, the shared code included, without anyone keeping a list of them; it costs one full read after each update that changes any of that code.

## Turned down

- Keying the file on only the modules that read a transcript, so an update that changes other main code keeps it: it would stay warm across more updates, but it rests on walking the module tree the build happens to produce, and one module missed serves reads made by older code.
- A version number in the code, raised by hand whenever reading a transcript changes: forgetting it once serves wrong reads without anything to show it.
- Keeping the git answers beside the reads: a worktree can be removed and a repository moved without any transcript changing, and asking git takes a moment per folder, not per session.
- Writing at every listing: a session at work changes its transcript every few seconds, and each write is the reads of every session.
- Writing at a quit too: the quit has a time budget for stopping sessions, and what a missed write costs is reading a few transcripts again.
