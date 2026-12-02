# A press that closes the drawer goes on to claude

- **Date:** 2026-12-01
- **Area:** [Opening it, and getting out](../architecture/history.md#opening-it-and-getting-out)

## Decision

A press on the dimmed claude beside the drawer closes the drawer and then does what it would have done with no drawer over it: claude takes the keys, a link there opens, a selection starts, and a claude that follows the mouse is sent the press.
The pointer's moves over the dimmed claude go on to it too, so a link there lights, with its tooltip, before it is pressed.

## Why

The scrim used to take that press for itself, so a press in claude's prompt only closed the drawer and a second press was needed to do what the first was meant for.
The moves go on as well because the app finds out whether a file path claude printed is a file only after the pointer reaches it, too late for a press that arrives with no move before it.
Every other surface that closes on a press elsewhere, such as a menu, the project switcher and the filter's calendar, lets that press through, so the drawer was the one place where it was lost.

## Turned down

- Passing on only a press in claude's prompt line: claude draws that line itself, so the app does not know where it is.
- Keeping the press for the scrim, so that a press meant only to close does nothing in claude: it cost a second press in the usual case, typing on in claude, to spare the rarer one.
