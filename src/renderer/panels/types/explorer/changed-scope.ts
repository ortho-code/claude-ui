import type { DiffPicks, DiffQuestion, DiffSummary } from '../../../../shared/diff/types';
import { questionOf, setOnTheirOwn } from '../../../../shared/diff/picks';
import type { ChangesRead } from '../editor/checkout-reads';
import type { MenuItem } from '../../../ui/menu';
import { ChangedRows, type RootQuestions } from './changed-rows';
import type { ListSection, Placed } from './files';
import type { ListedScope } from './listed-scope';
import { changedNote } from './notes';
import { filesOf } from './reading';
import type { ExplorerRoot } from './roots';
import type { ShownFile } from '../../../../shared/opening';

/** What Changed draws from: the panel's latest read of its roots, and the picks in force. */
export interface ChangedRead {
  roots: readonly ExplorerRoot[];
  /** Each root's latest read, by its path. */
  reads: ReadonlyMap<string, ChangesRead>;
  picks: DiffPicks;
  /** Why git refused the folder the panel looks in, where nothing inside it is a repository either; null otherwise. */
  failure: string | null;
  /** The summary of the checkout the panel looks in; null where its folder is no checkout. */
  summary: DiffSummary | null;
  /** The checkout the latest read looked in, or the folder, where that is no checkout; null before a read. */
  dir: string | null;
}

/** CHANGED: the files that changed in the checkouts the panel shows, a section per checkout (`ChangedRows`), counted without the roots that start folded, since those hold others' changes. */
export class ChangedScope implements ListedScope {
  private readonly rows: ChangedRows;

  /** `questions` is what a checkout's row asks of the panel, which All files' checkout rows ask too; `read` what the panel read last. */
  constructor(
    readonly questions: RootQuestions,
    private readonly read: () => ChangedRead,
  ) {
    this.rows = new ChangedRows(questions);
  }

  sections(): ListSection[] {
    const { roots, reads } = this.read();
    return this.rows.sections(roots.map((root) => ({ root, read: reads.get(root.path) })));
  }

  count(): number | null {
    return this.read().roots.length ? this.listed() : null;
  }

  note(): string {
    const { failure, summary, picks, dir, roots } = this.read();
    // The note speaks of the checkout the panel looks in, so of the question that one answers.
    const question: DiffQuestion = dir === null ? picks.question : questionOf(picks, dir);
    const mixed = setOnTheirOwn(picks, roots.map((root) => root.path)).length > 0;
    return changedNote({ failure, summary, question, mixed, nothing: this.listed() === 0 });
  }

  /** Git's refusal of the folder the panel looks in, where nothing inside it is a repository either. */
  failure(): string | null {
    return this.read().failure;
  }

  /** Each root, with how many files it lists, the main checkout the session changed nothing in muted, as a project heading's ungrouped sessions are. */
  jumps(reveal: (root: string) => void): MenuItem[] {
    const { roots, reads } = this.read();
    return roots.map((root) => ({ label: root.name, count: filesOf(reads.get(root.path)).length, muted: root.reason === 'shared', onSelect: () => reveal(root.path) }));
  }

  nameOf(path: string): string | undefined {
    return this.read().roots.find((root) => root.path === path)?.name;
  }

  /** A checkout's file, by its root and path. */
  placed(shown: ShownFile | null): Placed | null {
    return shown?.root ? { root: shown.root, path: shown.path.slice(shown.root.length + 1) } : null;
  }

  /** How many files the roots list, those of a root that starts folded left out. */
  private listed(): number {
    const { roots, reads } = this.read();
    return roots.filter((root) => !root.folded).reduce((sum, root) => sum + filesOf(reads.get(root.path)).length, 0);
  }
}
