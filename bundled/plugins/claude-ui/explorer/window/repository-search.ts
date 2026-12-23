import { reads } from './reads';

/** How often a shown panel has the repositories inside its folder found again: a clone, by claude or by hand, shows up within this, or at once on Find repositories again. */
const FIND_EVERY_MS = 60 * 60 * 1000;

/** The panels hearing main's `repositoriesFound`, told through one subscription for the whole window. */
const hearing = new Set<(dir: string) => void>();
let subscribed = false;

function hear(listener: (dir: string) => void): () => void {
  if (!subscribed) {
    subscribed = true;
    reads.onRepositoriesFound((dir) => {
      for (const each of hearing) each(dir);
    });
  }
  hearing.add(listener);
  return () => hearing.delete(listener);
}

/**
 * A panel's search for the repositories inside the folder it looks in: asked of main on Find repositories again, in the scope menu, and once every `FIND_EVERY_MS` while the panel is shown, `found` told when a scan of that folder found other repositories than before.
 * The first scan of a folder is the root read's to start (`readRoots`).
 */
export class RepositorySearch {
  /** The folder the panel's latest read looked in; null before one. */
  private folder: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly stopHearing: () => void;

  constructor(found: () => void) {
    this.stopHearing = hear((dir) => {
      if (dir === this.folder) found();
    });
  }

  /** The panel's read looked in `folder`. */
  looksIn(folder: string | null): void {
    this.folder = folder;
  }

  /** Find the repositories inside the folder again, ending once the scan has; nothing before the panel has read. */
  async findNow(): Promise<void> {
    if (this.folder !== null) await reads.findRepositories(this.folder);
  }

  setVisible(visible: boolean): void {
    if (visible && this.timer === null) this.timer = setInterval(() => void this.findNow(), FIND_EVERY_MS);
    if (!visible) this.stopTimer();
  }

  stop(): void {
    this.stopTimer();
    this.stopHearing();
  }

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
