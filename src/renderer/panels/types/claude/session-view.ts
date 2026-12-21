import type { MakeSessionView, SessionView, SessionViewPlace } from '../../contract';

/** The terminal area's one session view (`SessionView` in contract.ts): registered by whoever draws it, built once the pane offers its place. */

let make: MakeSessionView | null = null;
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
export function registerSessionView(maker: MakeSessionView): () => void {
  if (make) throw new Error('A session view is registered already.');
  make = maker;
  try {
    build();
  } catch (error) {
    // A maker that throws leaves the place free.
    make = null;
    throw error;
  }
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
