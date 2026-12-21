import type { DrawerEntry } from '../../contract';
import type { DrawerState } from './drawer';

/**
 * A view of the session on show that the terminal area places: in its drawer over the tab's terminal, or standing over the pane of a tab with no claude, with a bar beside the terminals and Ctrl+Shift+↑ and ↓ to step through it.
 * One is registered at a time; the pane (pane.ts) drives it through these calls and offers it the place it stands in (`SessionViewPlace`).
 */
export interface SessionView {
  readonly el: HTMLElement;
  /** Drawn beside the terminals, null for none. */
  readonly bar: HTMLElement | null;
  /** How the drawer's rail lists it, and whether it does now; also what a cold tab's button to open it is labelled by. */
  readonly entry: { icon: DrawerEntry['icon']; label: string; listed(): boolean };
  /** Whether it has the pane, rather than the live terminal or the pane's sentence. */
  readonly shown: boolean;
  /** Whether it stands in for a tab with no claude behind it. */
  readonly standing: boolean;
  /** The session on show changed, null for none. */
  follow(session: string | null): void;
  /** Session `session`'s tab has gone. */
  forget(session: string): void;
  /** Take the pane from the live terminal, or give it back; says whether anything changed. */
  setShown(shown: boolean): boolean;
  /** Stand in for a tab with no claude behind it, under `sentence`, with `start` to start it; null gives the pane back. */
  setStandalone(sentence: string | null, start?: HTMLElement): void;
  /** Something else took the drawer: close, keeping where it was for its next opening. */
  close(): void;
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
  /** Hand the pane back to the live terminal, with the keys. */
  leave(): void;
  /** Put `el` where the view now stands. */
  place(el: HTMLElement, state: DrawerState): void;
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
