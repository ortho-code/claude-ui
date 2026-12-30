import type { DiffQuestion, PanelData, PanelHost } from '@ortho-code/claude-ui-plugin-kit/app';
import { reads } from './reads';
import { DEFAULT_DIFF_PICKS, type DiffPicks, type ExplorerScope, foldsFor, picksFor, soundDiffPicks, withFolds, withLookOf, withQuestion, withReadHidden, withRootQuestion, withScope } from './picks';

/**
 * An Explorer's picks as the app keeps them for its entry, and the session whose look it shows: each session has its own question, scope, hiding and folds, kept beside that session, and one with none starts from the last pick made beside any; the checkouts set to a question of their own are the entry's.
 * Every pick is made beside the session shown and kept at once, and a session shown with no look of its own is given one, so a later pick beside another leaves it as it was.
 * Nothing is written before the kept picks have been read, since a write replaces what was kept for its part.
 */
export class Looks {
  private kept: DiffPicks = DEFAULT_DIFF_PICKS;
  /** The session whose look is shown, empty for none; null until one is shown. */
  private session: string | null = null;
  /** Whether the kept picks have been read; until then a pick is held here only. */
  private loaded = false;

  /** `host` keeps them for the panel's entry. */
  constructor(private readonly host: Pick<PanelHost, 'keepData' | 'keepSessionData'>) {}

  /** The picks in force: those of the session shown. */
  get picks(): DiffPicks {
    return picksFor(this.kept, this.session ?? '');
  }

  /** Take the picks the app kept for the entry, the defaults for an entry with nothing sound kept yet, to be shown afresh. */
  load(kept: PanelData): void {
    this.kept = soundDiffPicks({ ...(typeof kept.entry === 'object' ? kept.entry : {}), looks: kept.sessions }) ?? DEFAULT_DIFF_PICKS;
    this.loaded = true;
    this.session = null;
  }

  /** Show the look of session `session`, empty for none, giving it one of its own where it has none; `other` says whether it differs from the one shown, `first` whether none was shown before. */
  show(session: string): { other: boolean; first: boolean } {
    const other = session !== this.session;
    const first = this.session === null;
    this.session = session;
    if (other && session && !this.kept.looks?.[session]) this.keep(withLookOf(this.kept, session));
    return { other, first };
  }

  /** What is folded and opened by hand in the list of `scope` beside the session shown. */
  folds(scope: ExplorerScope): Readonly<Record<string, boolean>> {
    return foldsFor(this.kept, this.session ?? '', scope);
  }

  question(question: DiffQuestion): void {
    this.keep(withQuestion(this.kept, this.session ?? '', question));
  }

  rootQuestion(root: string, question: DiffQuestion | null): void {
    this.keep(withRootQuestion(this.kept, root, question));
  }

  scope(scope: ExplorerScope): void {
    this.keep(withScope(this.kept, this.session ?? '', scope));
  }

  readHidden(hidden: boolean): void {
    this.keep(withReadHidden(this.kept, this.session ?? '', hidden));
  }

  /** The checkouts set to a question of their own, by their roots. */
  private ownRoots(): string[] {
    return Object.keys(this.kept.roots ?? {});
  }

  /** Forget the question of each checkout set on its own whose folder is gone, as a removed worktree's, unless `gone` says the panel is by then; a check that fails forgets nothing. */
  forgetGone(gone: () => boolean): void {
    const roots = this.ownRoots();
    if (roots.length === 0) return;
    reads.folders(roots).then(
      (present) => {
        if (!gone()) this.forget(roots.filter((root) => !present.includes(root)));
      },
      () => undefined,
    );
  }

  /** Forget the questions of the checkouts at `gone`, whose folders are gone. */
  private forget(gone: readonly string[]): void {
    if (gone.length > 0) this.keep(gone.reduce((picks, root) => withRootQuestion(picks, root, null), this.kept));
  }

  /** Keep `folds` for the list of `scope` beside the session shown; with no session, nothing is kept. */
  keepFolds(scope: ExplorerScope, folds: Readonly<Record<string, boolean>>): void {
    if (this.session) this.keep(withFolds(this.kept, this.session, scope, folds));
  }

  /** Keep `picks`, writing only the parts that changed: the entry's, and the look beside each session. */
  private keep(picks: DiffPicks): void {
    const before = this.kept;
    this.kept = picks;
    if (!this.loaded) return;
    const entry = entryPart(picks);
    if (JSON.stringify(entry) !== JSON.stringify(entryPart(before))) void this.host.keepData(entry);
    for (const [session, look] of Object.entries(picks.looks ?? {})) if (JSON.stringify(look) !== JSON.stringify(before.looks?.[session])) void this.host.keepSessionData(session, look);
  }
}

/** The picks the entry keeps as a whole: all but the looks, which are kept beside each session. */
function entryPart(picks: DiffPicks): Omit<DiffPicks, 'looks'> {
  const entry = { ...picks };
  delete entry.looks;
  return entry;
}
