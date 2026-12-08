# A record filter takes contains

- **Date:** 2026-12-08
- **Area:** [Plugins of your own](../plugins.md#a-record-filter)

## Decision

A plugin's filter of a Claude Code record by its type takes `contains`, as a filter of a tool's calls does: only a record holding the text anywhere in it is handed, and a raw line is parsed for it only when it holds both the type and the text.

## Why

A tracker's ticket is often named only in a slash command's arguments, such as `/research T-12`, which live in a `user` record; every tool result is a `user` record too, about a quarter of a transcript, so without `contains` such a plugin is handed all of them, and the listing parses each for it.
Asking for `user` records holding `<command-args>` hands it the prompts that ran a command with arguments, and leaves text pasted into those arguments, and a tool result quoting the tag, to the plugin to skip.

## Turned down

- A filter of its own for the prompts a person typed: a second kind of filter for what `contains` already says, and the plugin still reads the command's arguments out of the prompt itself.
- Matching on the record's `message.content` alone: `contains` then means the whole of what is handed for a tool and part of it for a record, two meanings for one field.
