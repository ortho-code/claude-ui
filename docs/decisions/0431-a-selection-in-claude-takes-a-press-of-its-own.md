# A selection in claude takes a press of its own

- **Date:** 2026-12-29
- **Area:** [Stopping a session](../architecture/claude.md#stopping-a-session-is-a-request-claude-may-answer-it-with-a-question)

## Decision

An ask to leave presses Ctrl-C once more when text stands selected in claude's own screen, which main works out from the mouse and keys the window sends claude.

## Why

Claude clears its selection on the first Ctrl-C and does nothing else with it, so after copying some text a stop, a close or a finish came one press short, and the session ran on with nothing asked.

## Turned down

- One more press at every ask: with nothing selected it lands on whatever claude asks on its way out, and together with the one for a turn it makes a pair, which ends such a question unanswered.
- A click in claude first, to clear the selection: it can land on something claude acts on.
- Esc, a change of focus or a resize first: none of them cleared the selection when tried.
- Reading claude's "copied to clipboard" from its output: claude says it only where it copied, and its auto-copy can be turned off, while a double click on blank space copied nothing and still took the press.
