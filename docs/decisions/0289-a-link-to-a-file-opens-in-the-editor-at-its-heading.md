# A link to a file opens in the Editor, at its heading

- **Date:** 2026-12-01
- **Area:** [The `terminal` type](../architecture/panels.md#the-terminal-type)

## Decision

A link claude sends in a session tab's terminal, or writes in a reply the history shows, that names a file opens it in the Editor: a path with no scheme, relative to the session's folder or absolute, or, in the terminal, a `file://` address on this machine.
A fragment on it lands there: `#L12` or `#12` on that line, and any other on the heading whose anchor it is, by github-slugger's rule for GitHub-style heading anchors, in the file as it is on disk; a heading the file does not have leaves it where opening it puts it.
The same holds for a path claude prints as plain text with a fragment of ASCII letters, digits, `_` and `-` after it.
A link naming no file says so, a folder included; opening a folder in the Explorer is left for later.
One router opens such a link for the terminal and the history alike.

## Why

Claude sent a markdown link to a repository's file as a relative path with a heading's anchor, and the terminal took only a `file://` address for a file, so such a link went to the browser opener, which refuses all but web addresses; in the history the same link did nothing at all.
The heading is found in the file as it is, since the Editor has no rendered markdown view yet; once it has one, the link can land on the rendered heading instead.

## Turned down

- Opening the file at its top until the Editor renders markdown: the heading is the reason the link was written, and its line is already known from the file.
- Opening a link to a folder in the Explorer now: it is a separate feature, and a folder named by a link has not been seen.
