import { reads } from './reads';
import { ChangedRows, changeMark, type RootQuestions } from './changed-rows';
import { foldKey, span, type ListedFile, type ListedFolder, type ListSection, type Placed } from './files';
import type { ListedScope } from './listed-scope';
import { filesOf } from './reading';
import { folderName, type ExplorerRoot } from './roots';
import { joined } from './session-scope';
import type { ChangesRead, DiffFile, FolderEntry, FolderListing, MenuItem, ShownFile } from '@ortho-code/claude-ui-plugin-kit/app';

/**
 * ALL FILES: every file and folder of the Explorer's roots, a folder read only once it is opened, so a tree of any size costs only what is open; every folder starts folded.
 * A file Changed lists wears Changed's letter for its checkout's question, and a folder holding one, folded or not, a dot; an entry git ignores, anything inside a folder it ignores, and git's own folder read quieter; main watches each folder listed while this scope is on show, and a change there lists that folder, and every folder open under it, again.
 */

/** A folder to list: its absolute path, and whether it is inside a folder git ignores. */
interface Wanted {
  dir: string;
  inIgnored: boolean;
}

/** What a panel hears of main's watches: a watched folder's change, and main starting again with nothing watched. */
interface WatchListener {
  changed(dir: string): void;
  restarted(): void;
}

/** The panels listening to main's watches, told through one subscription to main for the whole window. */
const hearing = new Set<WatchListener>();
let subscribed = false;

/** Hear every change main tells of a watched folder, and main starting again, until the returned function is called. */
function hear(listener: WatchListener): () => void {
  if (!subscribed) {
    subscribed = true;
    reads.onFolderChanged((dir) => {
      for (const each of hearing) each.changed(dir);
    });
    reads.onMainRestart(() => {
      for (const each of hearing) each.restarted();
    });
  }
  hearing.add(listener);
  return () => hearing.delete(listener);
}

export class AllFiles implements ListedScope {
  private roots: readonly ExplorerRoot[] = [];
  private folds: Readonly<Record<string, boolean>> = {};
  /** Each folder's latest listing, by its absolute path. */
  private readonly listed = new Map<string, FolderListing>();
  /** The folders main watches for this panel, joined, so the same set is not asked again. */
  private watching = '';
  private stopHearing: (() => void) | null = null;
  /** Each file Changed lists, by its absolute path. */
  private changes = new Map<string, DiffFile>();
  /** Every folder holding a file Changed lists, by its absolute path. */
  private holding = new Set<string>();

  /** A checkout's row as Changed draws it, with buttons of its own, since a button sits in one list at a time. */
  private readonly rows: ChangedRows;
  /** Each checkout's latest read, by its path. */
  private reads: ReadonlyMap<string, ChangesRead> = new Map();

  /** `owner` names the panel to main's watches; `heard` is told once a change on disk has been listed; `shown` says whether All files is on show in a panel still mounted, without which nothing is watched, so a listing that lands after a switch or a close starts no watch; `questions` is what a checkout's row asks of the panel. */
  constructor(
    private readonly owner: string,
    private readonly heard: () => void,
    private readonly shown: () => boolean,
    questions: RootQuestions,
  ) {
    this.rows = new ChangedRows(questions);
  }

  /** Show `roots`, with `folds` as what is folded and opened by hand, from what is listed now, each file Changed lists in `reads`, by checkout, marked as Changed marks it. */
  arrange(roots: readonly ExplorerRoot[], folds: Readonly<Record<string, boolean>>, reads: ReadonlyMap<string, ChangesRead>): void {
    this.roots = roots;
    this.folds = folds;
    this.reads = reads;
    this.changes = new Map();
    this.holding = new Set();
    for (const [checkout, read] of reads) {
      // With every untracked file listed, a folder git lists whole is a repository inside the checkout, changed or not, whose changes only its own read marks, where it is one of the repositories read.
      for (const file of filesOf(read).filter((each) => !each.path.endsWith('/'))) {
        const path = joined(checkout, file.path);
        this.changes.set(path, file);
        for (let at = path.lastIndexOf('/'); at > 0; at = path.lastIndexOf('/', at - 1)) this.holding.add(path.slice(0, at));
      }
    }
  }

  /**
   * List what the roots arranged show: each root open, and every folder opened by hand inside an open one; with `again` every one of them, else only those not listed yet.
   * Then watch exactly those folders.
   */
  async read(again: boolean): Promise<void> {
    const done = new Set<string>();
    // A folder opened inside another becomes wanted only once the other is listed, so list until nothing new is wanted.
    for (let wanted = this.wanted(); ; wanted = this.wanted()) {
      const asked = wanted.filter((each) => !done.has(each.dir) && (again || !this.listed.has(each.dir)));
      if (!asked.length) break;
      await this.list(asked);
      for (const each of asked) done.add(each.dir);
    }
    this.watch();
  }

  /** Stop watching, while another scope is on show or the panel is gone. */
  stop(): void {
    this.stopHearing?.();
    this.stopHearing = null;
    if (this.watching === '') return;
    this.watching = '';
    reads.watchFolders(this.owner, []);
  }

  sections(): ListSection[] {
    return this.roots.map((root) => {
      const listing = this.listed.get(root.path);
      const files: ListedFile[] = [];
      const folders: ListedFolder[] = [];
      if (!this.folded(root.path, '')) this.collect(root.path, '', files, folders);
      // A checkout's row as Changed's says it, its branch, base and own question and its kebab, the kebab only where git read it; a folder no repository holds has no branch or base, and an own question only one kept from when it was a checkout.
      const read = this.reads.get(root.path);
      const { marks, kebab } = this.rows.rootParts(root, read);
      return {
        path: root.path,
        name: root.name,
        folded: root.folded,
        quiet: root.reason === 'shared',
        marks,
        trail: listing?.kind === 'failed' ? [span('explorer-root-failed', 'unreadable')] : moreTrail(listing),
        kebab: read?.kind === 'summary' ? kebab : null,
        files,
        folders,
        foldersFolded: true,
      };
    });
  }

  /** No count: counting every file would read the whole tree. */
  count(): null {
    return null;
  }

  /** Why the first root could not be read; empty otherwise, any other root's or folder's failure said on its row. */
  note(): string {
    const why = this.failure();
    return why === null ? '' : `Could not read this folder: ${why.replace(/\.$/, '')}.`;
  }

  /** Why the first root could not be read; null otherwise, so git's refusal of a folder no repository holds is no failure here. */
  failure(): string | null {
    const first = this.roots[0] ? this.listed.get(this.roots[0].path) : undefined;
    return first?.kind === 'failed' ? first.error : null;
  }

  jumps(reveal: (root: string) => void): MenuItem[] {
    return this.roots.map((root) => ({ label: root.name, muted: root.reason === 'shared', onSelect: () => reveal(root.path) }));
  }

  nameOf(path: string): string | undefined {
    return this.roots.find((root) => root.path === path)?.name;
  }

  /** Any file under a root, by the deepest root holding it. */
  placed(shown: ShownFile | null): Placed | null {
    const file = shown?.path ?? null;
    if (file === null) return null;
    const root = this.roots.filter((each) => file.startsWith(`${each.path}/`)).reduce<ExplorerRoot | null>((deepest, each) => (deepest && deepest.path.length >= each.path.length ? deepest : each), null);
    return root ? { root: root.path, path: file.slice(root.path.length + 1) } : null;
  }

  /** Whether the root at `root`, or the folder at `path` in it, is folded: as folded or opened by hand, else a root as it starts and a folder folded. */
  private folded(root: string, path: string): boolean {
    if (path === '') return this.folds[foldKey(root, '')] ?? this.roots.find((each) => each.path === root)?.folded ?? false;
    return this.folds[foldKey(root, path)] ?? true;
  }

  /** The folders to list now: each open root, and every folder opened inside an open one that its parent's listing has. */
  private wanted(): Wanted[] {
    const out: Wanted[] = [];
    const walk = (root: string, path: string, inIgnored: boolean): void => {
      const dir = path ? `${root}/${path}` : root;
      out.push({ dir, inIgnored });
      const listing = this.listed.get(dir);
      if (listing?.kind !== 'listed') return;
      for (const entry of listing.entries) {
        const inner = path ? `${path}/${entry.name}` : entry.name;
        if (entry.folder && !this.folded(root, inner)) walk(root, inner, entry.ignored);
      }
    };
    for (const root of this.roots) if (!this.folded(root.path, '')) walk(root.path, '', false);
    return out;
  }

  private async list(asked: readonly Wanted[]): Promise<void> {
    const found = await Promise.all(asked.map((each) => reads.listFolder(each.dir, each.inIgnored)));
    asked.forEach((each, at) => this.listed.set(each.dir, found[at]!));
  }

  /** What an open folder holds, into `files` and `folders`, by their paths from the root, and what each open folder inside it holds, the same way. */
  private collect(root: string, path: string, files: ListedFile[], folders: ListedFolder[]): void {
    const listing = this.listed.get(path ? `${root}/${path}` : root);
    if (listing?.kind !== 'listed') return;
    for (const entry of listing.entries) {
      const inner = path ? `${path}/${entry.name}` : entry.name;
      const full = joined(root, inner);
      if (!entry.folder) {
        files.push(fileOf(inner, entry, this.changes.get(full)));
        continue;
      }
      const held = this.listed.get(full);
      const trail = held?.kind === 'failed' ? [span('explorer-root-failed', 'unreadable')] : moreTrail(held);
      folders.push({ path: inner, quiet: entry.ignored, trail: this.holding.has(full) ? [...trail, changeDot()] : trail, tooltip: entry.link === null ? inner : `${inner}, a link to ${entry.link}` });
      if (!this.folded(root, inner)) this.collect(root, inner, files, folders);
    }
  }

  /** Watch the folders listed and open, and hear their changes, asking main only when the set differs from the one it watches. */
  private watch(): void {
    if (!this.shown()) return;
    const dirs = this.wanted().map((each) => each.dir);
    this.stopHearing ??= hear({ changed: (dir) => void this.changed(dir), restarted: () => void this.restarted() });
    const joinedDirs = dirs.join('\n');
    if (joinedDirs === this.watching) return;
    this.watching = joinedDirs;
    reads.watchFolders(this.owner, dirs);
  }

  /** A watched folder changed: list it again, and every open folder under it, since a `.gitignore` in it reaches them too, then any folder kept open that the change brought back. */
  private async changed(dir: string): Promise<void> {
    const asked = this.wanted().filter((each) => each.dir === dir || each.dir.startsWith(`${dir}/`));
    if (!asked.length || !this.shown()) return;
    await this.list(asked);
    // Lists what the change made wanted and not yet listed, and watches what is wanted now.
    await this.read(false);
    this.heard();
  }

  /** Main started again, watching nothing and having seen no change since it stopped: list every folder shown again, and watch them again. */
  private async restarted(): Promise<void> {
    if (!this.shown()) return;
    this.watching = '';
    await this.read(true);
    this.heard();
  }
}

/** The roots All files lists: the Explorer's roots without the repositories nested in the first, which are folders of its tree; with no checkout, the folder the panel looks in first. */
export function filesRoots(roots: readonly ExplorerRoot[], dir: string | null): ExplorerRoot[] {
  const own = roots.filter((root) => root.reason !== 'nested');
  if (dir === null || own.some((root) => root.reason === 'works')) return own;
  return [{ path: dir, name: folderName(dir), reason: 'works', folded: false }, ...own];
}

/** A file's row: Changed's letter where `change` says Changed lists it, else none, quieter where git ignores it, and a link's target in its tooltip. */
function fileOf(path: string, entry: FolderEntry, change: DiffFile | undefined): ListedFile {
  const mark = change ? changeMark(change) : { letter: '', tone: 'normal' as const };
  return { path, ...mark, quiet: entry.ignored, trail: () => [], tooltip: entry.link === null ? path : `${path}, a link to ${entry.link}` };
}

/** The dot at the end of a folder's row that holds a file Changed lists, folded or not, in the tone of a change. */
function changeDot(): HTMLElement {
  const dot = span('explorer-change-dot tone-attention', '');
  dot.title = 'Holds a changed file';
  return dot;
}

/** What a folder's row says at its end: how many entries it holds past those listed, where it holds more than a folder lists; nothing otherwise. */
function moreTrail(listing: FolderListing | undefined): Node[] {
  return listing?.kind === 'listed' && listing.more > 0 ? [span('explorer-more', `${listing.more.toLocaleString('en')} more not listed`)] : [];
}
