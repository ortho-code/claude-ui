# The session list stays the app's own

- **Date:** 2026-12-22
- **Area:** [Principles](../principles.md#the-app-is-the-sessions-the-agents-terminal-and-the-handles)
- **Replaces in part** [0369](0369-the-app-is-the-sessions-the-agents-terminal-and-the-handles.md): the session list, its views, the switcher and the projects are the app's own, part of the sessions, rather than a plugin; the tabs still become one.
- **Replaces in part** [0359](0359-one-panel-contract-for-the-apps-panel-types-and-a-plugins.md), as 0369 had changed it: the Sessions panel stays an exception to the panel contract, as the core of the app, rather than until it moves.

## Decision

The session list is the app's own, beside the sessions it shows: the list and its rows, its views and the view menu, the filter, the folds, selecting several and its bar, the switcher, and the projects with their names, their order and the one on show.
It is shaped through what plugins add to it, as it already is: views, a grouping, a nesting, marks, actions on a session and on a heading, session fields and sorts; and through `session-view` panels, which show any view, a plugin's included.
The app keeps one view of its own, Everything, so the list always has one to show.
The tabs remain the part of the terminal area to become a plugin, one you can switch off to work one session at a time from the list.

## Why

A plugin is worth having where someone would switch it off or put another in its place.
Switched off, the session list would leave the app showing no sessions, and everything a user may want otherwise in it is already a handle other plugins fill, so a list of a plugin's would only be a replacement nobody asked for.
What the list holds is asked by every other surface too: the project on show, with the session on show in it, decides where panels run, and is what `project:current` means; and a session's menu is one menu on every surface ([A session's menu holds everything about it](../architecture/claude.md#a-sessions-menu-holds-everything-about-it)).

## Turned down

- The session list as a plugin the app ships, over a handle giving every session as data and one drawing what the other plugins registered: a list nobody would switch off, for a move of about 4,500 lines of code and 52 files of window checks.
- The projects as the list's and the list a plugin, read by the tab bar and the panels through an API it offers: every surface would require the list.
