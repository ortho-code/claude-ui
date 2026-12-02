# A pinned bar is square along its top

- **Date:** 2026-12-02
- **Area:** [Traps worth knowing](../architecture/ui-conventions.md#traps-worth-knowing)

## Decision

A filled bar with rounded corners that pins while what is under it scrolls, such as a group's heading in the session list, a list panel's section heading, or a part's heading in Settings, is rounded at rest and square along its top while pinned.
It then meets the edge or the heading it pins against, and nothing scrolling under it shows in its top corners.
Its bottom corners stay rounded while pinned, and what scrolls under it shows in them.

## Why

A row scrolling under a pinned bar showed in the cut-outs of its rounded corners, which read as a fault at the top, where the bar meets an edge, and not at the bottom, where the rows go on under it anyway.
Chromium knows when an element is pinned (a `scroll-state` container query), so the square top follows the pin without any code watching the scroll.

## Turned down

- Rounded while pinned too, with the bar's whole box painted in the colour behind it so the cut-outs show plain background: no row shows in any corner, but each surface has to name the colour behind it, and the square top meeting the edge reads better.
- Square bars, pinned or not: gives up the card's corner the bars share with the rows under them.
- Watching the scroll in code to mark a pinned bar: what the container query does without it.
