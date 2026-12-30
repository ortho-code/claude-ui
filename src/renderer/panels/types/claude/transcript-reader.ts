import type { MakeTranscriptReader, TranscriptReader, TranscriptReaderPlace } from '@ortho-code/claude-ui-plugin-kit/app';

/** The terminal area's one transcript reader (`TranscriptReader` in the plugin kit): registered by whoever draws it, built once the pane offers its place. */

let make: MakeTranscriptReader | null = null;
let view: TranscriptReader | null = null;
let offered: { place: TranscriptReaderPlace; changed: (view: TranscriptReader | null, gone: TranscriptReader | null) => void } | null = null;

/** The view registered, once the pane has offered its place; null for none. */
export function transcriptReader(): TranscriptReader | null {
  return view;
}

/**
 * Register the transcript reader `maker` builds, once the pane offers its place; what it answers takes it off again.
 * It throws while another is registered: the drawer, the bar and the keys hold one.
 */
export function registerTranscriptReader(maker: MakeTranscriptReader): () => void {
  if (make) throw new Error('A transcript reader is registered already.');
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
export function offerPlace(place: TranscriptReaderPlace, changed: (view: TranscriptReader | null, gone: TranscriptReader | null) => void): void {
  offered = { place, changed };
  build();
}

function build(): void {
  if (!make || !offered || view) return;
  view = make(offered.place);
  offered.changed(view, null);
}
