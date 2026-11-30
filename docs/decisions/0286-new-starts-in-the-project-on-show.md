# + New starts in the project on show

- **Date:** 2026-11-30
- **Area:** [Starting a session](../architecture/session-list.md#starting-a-session)

## Decision

+ New in the sidebar's header starts a session in the project on show, whatever view the list shows, and a ▾ beside it lists the ways to start one there, New session and New worktree session…, as a project heading's ▾ does, then In another folder….
In All, + New asks for a folder, as it always did, and its ▾ offers only another folder.
A `session-view` panel gets no such control.

## Why

A view with sections, and Recent, draws no project headings, so the + and ▾ on a heading were gone there, and + New, which asked for a folder every time, was the only way left to start a session.
The project on show is named in the switcher right beside + New, so a press there reads as that project.

## Turned down

- The project's heading over a view's sections while one project is on show: a row taken only to hold a button, and still nothing in All.
- A + beside the project switcher: the header has no room for it in a 320px sidebar.
- The same control in a `session-view` panel: its rows only open sessions, and in All it has no project to start in.
