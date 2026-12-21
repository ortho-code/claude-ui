import type { DrawerEntry } from '../../contract';

/** Where a session view stands: closed, in the drawer over the tab's terminal, or over the whole pane of a tab with no claude behind it. */
export type SessionViewWhere = 'closed' | 'drawer' | 'whole';

/** What comes with where it stands: over a cold tab's pane, the sentence the pane says and the button that starts the tab; closed, `taken` when something else took the drawer, so its next opening comes back where it was. */
export type SessionViewHow = { sentence: string; start: HTMLElement } | { taken: true };

/**
 * A view of the session on show that the terminal area places: in its drawer over the tab's terminal, or standing over the pane of a tab with no claude, with a bar beside the terminals and Ctrl+Shift+↑ and ↓ to step through it.
 * One is registered at a time; the pane (pane.ts) decides where it stands, tells it (`placed`), and hands the keys back to the terminal when it leaves, so a view keeps none of that itself; it asks to be opened or to leave through the place it is offered (`SessionViewPlace`).
 */
export interface SessionView {
  readonly el: HTMLElement;
  /** Drawn beside the terminals, null for none. */
  readonly bar: HTMLElement | null;
  /** How the drawer's rail lists it, and whether it does now; also what a cold tab's button to open it is labelled by. */
  readonly entry: { icon: DrawerEntry['icon']; label: string; listed(): boolean };
  /** The session on show changed, null for none; a view open on the session it leaves asks to leave first (`SessionViewPlace.leave`). */
  follow(session: string | null): void;
  /** Session `session`'s tab has gone. */
  forget(session: string): void;
  /** Where it now stands, the pane having put its element there. */
  placed(where: SessionViewWhere, how?: SessionViewHow): void;
  /** Ctrl+Shift+↑ (-1) or ↓ (1) while it is shown; says whether there was anywhere to go. */
  step(by: -1 | 1): boolean;
  /** Ctrl+Shift+↑ from live: open it at the last place worth going to. */
  openLast(): void;
  /** Whether the tab on show's terminal is in view. */
  setLive(live: boolean): void;
  /** The transcript of the session on show may have grown. */
  transcriptGrew(): void;
}

/** What the terminal area offers the view it places. */
export interface SessionViewPlace {
  /** Open the view on the tab on show, over its terminal or standing for it: every way in. */
  open(): void;
  /** Close it: over a live tab the keys go back to the terminal, over a cold tab's pane the pane's sentence comes back. */
  leave(): void;
  /** What the drawer's rail lists may have changed. */
  relist(): void;
  /** The drawer's Full screen button, for the view's head. */
  readonly fullScreenButton: HTMLButtonElement;
}

type MakeView = (place: SessionViewPlace) => SessionView;

let make: MakeView | null = null;
let view: SessionView | null = null;
let offered: { place: SessionViewPlace; changed: (view: SessionView | null, gone: SessionView | null) => void } | null = null;

/** The view registered, once the pane has offered its place; null for none. */
export function sessionView(): SessionView | null {
  return view;
}

/**
 * Register the session view `maker` builds, once the pane offers its place; what it answers takes it off again.
 * It throws while another is registered: the drawer, the bar and the keys hold one.
 */
export function registerSessionView(maker: MakeView): () => void {
  if (make) throw new Error('A session view is registered already.');
  make = maker;
  build();
  return () => {
    if (make !== maker) return;
    make = null;
    const gone = view;
    view = null;
    if (gone) offered?.changed(null, gone);
  };
}

/** The pane offers its place, and hears each view that comes or goes. */
export function offerPlace(place: SessionViewPlace, changed: (view: SessionView | null, gone: SessionView | null) => void): void {
  offered = { place, changed };
  build();
}

function build(): void {
  if (!make || !offered || view) return;
  view = make(offered.place);
  offered.changed(view, null);
}
