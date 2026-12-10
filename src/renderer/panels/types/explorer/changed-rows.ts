import type { DiffFile, DiffQuestion } from '../../../../shared/diff/types';
import type { ChangesRead } from '../editor/checkout-reads';
import type { ExplorerRoot } from './roots';
import { QUESTION_NAMES } from './questions';
import { kebabButton, type MenuItem } from '../../../ui/menu';
import { WORKTREE_ICON } from '../../../ui/svg';
import { element } from '../../../ui/dom';
import type { Tone } from '../../../ui/tone';
import { span, type ListedFile, type ListSection } from './files';

/**
 * What Changed lists, as the Explorer's list draws it: a section per checkout, its row naming the branch it has out where that is not the folder's own name, the base its branch keeps, where it keeps one, the question it is set to on its own, where it is, and its count, with a kebab to pick that question and its base; its files under it with git's letter and the lines each adds and removes.
 */

/** One checkout as Changed lists it: the root, and its latest read, none before the first. */
export interface RootSection {
  root: ExplorerRoot;
  read: ChangesRead | undefined;
}

/** The colour a file's letter takes, from the words every lead takes (tone.css): changed, new, gone, moved. */
const TONE: Record<DiffFile['status'], Tone> = { M: 'attention', A: 'positive', U: 'positive', D: 'danger', R: 'normal' };

/** What a checkout's row asks of the panel: which question the checkout answers, which one it is set to on its own, null while it follows the panel's, and its kebab's menu. */
export interface RootQuestions {
  answers(root: string): DiffQuestion;
  own(root: string): DiffQuestion | null;
  items(root: string): MenuItem[];
}

export class ChangedRows {
  /** Each root's kebab, by the root's path, built once. */
  private readonly kebabs = new Map<string, HTMLButtonElement>();

  constructor(private readonly questions: RootQuestions) {}

  sections(roots: readonly RootSection[]): ListSection[] {
    return roots.map(({ root, read }) => this.section(root, read));
  }

  /** What a checkout's row says between its name and its trail, and the kebab at its end, from its latest read. */
  rootParts(root: ExplorerRoot, read: ChangesRead | undefined): { marks: HTMLElement[]; kebab: HTMLButtonElement } {
    const own = this.questions.own(root.path);
    const marks = [branchMark(read, root.name), this.questions.answers(root.path) === 'since' ? branchBaseMark(read) : null, own === null ? null : questionMark(own)];
    return { marks: marks.filter((mark) => mark !== null), kebab: this.kebabOf(root.path) };
  }

  /** A checkout's section; a read git refused says so in place of the count. */
  private section(root: ExplorerRoot, read: ChangesRead | undefined): ListSection {
    return {
      path: root.path,
      name: root.name,
      folded: root.folded,
      // The repository's main checkout, a root because the session's record lists no change there, holds others' changes.
      quiet: root.reason === 'shared',
      ...this.rootParts(root, read),
      trail: rootTrail(read),
      files: (read?.kind === 'summary' ? read.summary.files : []).map(listed),
    };
  }

  /** The kebab a root's question is picked from. */
  private kebabOf(rootPath: string): HTMLButtonElement {
    let kebab = this.kebabs.get(rootPath);
    if (!kebab) {
      kebab = kebabButton('compact explorer-root-kebab', 'Pick what this checkout shows', () => this.questions.items(rootPath));
      this.kebabs.set(rootPath, kebab);
    }
    return kebab;
  }
}

/** What leads a changed file's row: git's letter, in its status's tone. */
export const changeMark = (file: DiffFile): { letter: string; tone: Tone } => ({ letter: file.status, tone: TONE[file.status] });

/** A changed file as the list draws it: git's letter in its status's tone, a rename's old path in its tooltip. */
function listed(file: DiffFile): ListedFile {
  return { path: file.path, ...changeMark(file), trail: () => trailOf(file), tooltip: file.from ? `${file.from} → ${file.path}` : file.path };
}

/** What a root's row says at its end: how many files changed there, or that git would not say. */
function rootTrail(read: ChangesRead | undefined): Node[] {
  if (!read) return [];
  if (read.kind === 'failed') return [span('explorer-root-failed', 'unreadable')];
  return [document.createTextNode(String(read.summary.files.length))];
}

/** The branch a root has out, after its name: the branch mark a worktree session's tab wears, then the branch, none where it is the folder's own name, as for a worktree made for one branch, or where there is none. */
function branchMark(read: ChangesRead | undefined, name: string): HTMLElement | null {
  const branch = read?.kind === 'summary' ? read.summary.branch : null;
  if (!branch || branch === name) return null;
  const mark = element('span', 'explorer-branch');
  mark.innerHTML = WORKTREE_ICON;
  mark.append(span('explorer-branch-name', branch));
  mark.title = branch;
  return mark;
}

/**
 * The base a root's own branch keeps, after its branch, so a count that differs from its neighbours' says why; none for a guessed base or the project's, which every checkout of the repository shares.
 * Drawn only while the root answers Since branched, the one question a base changes.
 */
function branchBaseMark(read: ChangesRead | undefined): HTMLElement | null {
  const base = read?.kind === 'summary' ? read.summary.base : null;
  if (base?.source !== 'branch') return null;
  const mark = span('explorer-mark explorer-base', `from ${base.ref}`);
  mark.title = `Since branched is measured from ${base.ref}, kept for this branch.`;
  return mark;
}

/** The question a root is set to on its own, before its count, so a count that differs from its neighbours' says why. */
function questionMark(question: DiffQuestion): HTMLElement {
  const mark = span('explorer-mark explorer-question', QUESTION_NAMES[question]);
  mark.title = `This checkout shows ${QUESTION_NAMES[question]}, set on its own.`;
  return mark;
}

/** What a row says at its end: the lines it adds and those it removes, each only when there are any, `new` for an untracked file, whose every line is new, or `binary` for a file with no lines to count. */
function trailOf(file: DiffFile): Node[] {
  if (file.binary) return [document.createTextNode('binary')];
  if (file.status === 'U') return [span('diff-added', 'new')];
  const parts = [...(file.added ? [span('diff-added', `+${file.added}`)] : []), ...(file.deleted ? [span('diff-deleted', `−${file.deleted}`)] : [])];
  return parts.flatMap((part, at) => (at ? [document.createTextNode(' '), part] : [part]));
}
