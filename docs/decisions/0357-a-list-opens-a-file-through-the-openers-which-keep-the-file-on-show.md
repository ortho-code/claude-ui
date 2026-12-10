# A list opens a file through the openers, which keep the file on show

- **Date:** 2026-12-10
- **Area:** [Processes](../architecture/processes.md#processes)

## Decision

A file opened from a list of a checkout's changed files is opened through the openers like any file, carrying how the list compares it: the checkout's root, the question and the commit it was read against, and the files a step goes through, in the list's order.
The opener of files says which file it shows for the tab on show, and the app keeps it, so a list marks that file's row whoever opens files; it is unsaid as the plugin that said it goes.

## Why

A list then works with any opener of files, the Editor or one of your own, and `openers` in the settings chooses for a press in the list as for any other.
The comparison travels with the file, so an opener shows what the list showed, and the stepping order with it, rather than each opener reading it again.

## Turned down

- The list calling the Editor's own API to open a file and to ask which one it shows: the list would work with the Editor alone.
- The opener reading the comparison itself from the file's path: it could differ from what the list showed, which was read for its own question.
