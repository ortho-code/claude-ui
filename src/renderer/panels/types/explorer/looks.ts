import { DEFAULT_DIFF_PICKS, type DiffPicks, type DiffQuestion, type ExplorerScope } from '../../../../shared/diff/types';
import { foldsFor, picksFor, withFolds, withLookOf, withQuestion, withReadHidden, withRootQuestion, withScope } from '../../../../shared/diff/picks';

/**
 * An Explorer's picks as kept in its data file, and the session whose look it shows: each session has its own question, scope, hiding and folds, and one with none starts from the last pick made beside any.
 * Every pick is made beside the session shown and kept at once, and a session shown with no look of its own is given one, so a later pick beside another leaves it as it was.
 * Nothing is written before the kept picks have been read, since a write replaces the whole of them.
 */
export class Looks {
  private kept: DiffPicks = DEFAULT_DIFF_PICKS;
  /** The session whose look is shown, empty for none; null until one is shown. */
  private session: string | null = null;
  /** Whether the kept picks have been read; until then a pick is held here only. */
  private loaded = false;

  /** `entry` is the panel's key, which names its data file. */
  constructor(private readonly entry: string) {}

  /** The picks in force: those of the session shown. */
  get picks(): DiffPicks {
    return picksFor(this.kept, this.session ?? '');
  }

  /** Take the picks main kept, none for a panel with nothing kept yet, to be shown afresh. */
  load(kept: DiffPicks | undefined): void {
    if (kept) this.kept = kept;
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

  /** Keep `folds` for the list of `scope` beside the session shown; with no session, nothing is kept. */
  keepFolds(scope: ExplorerScope, folds: Readonly<Record<string, boolean>>): void {
    if (this.session) this.keep(withFolds(this.kept, this.session, scope, folds));
  }

  private keep(picks: DiffPicks): void {
    this.kept = picks;
    if (this.loaded) void window.claudeUi.setDiffPicks(this.entry, picks);
  }
}
