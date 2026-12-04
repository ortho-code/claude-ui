import { listCard, setFolded } from '../../../ui/card';
import { element } from '../../../ui/dom';
import { flash } from '../../../ui/flash';
import { placeChildren, Keyed } from '../../../ui/keyed';
import type { Tone } from '../../../ui/tone';
import '../../../ui/tone.css';
import '../../../ui/members-rail.css';
import '../list.css';
import './files.css';

/**
 * The Explorer's list of files, a section per root, flat or as a tree, in the compact row a list panel of changed files draws (list.css), so the two read alike.
 * Each root is a row of its own, its name, then the marks its section gives it, what its row says at its end, such as a count, and its kebab, where it has one, its files under it inside an index line, as a custom group's sessions sit in the session list; a root is folded or open as its section says it starts until it is folded or opened by hand, and a folder as its section says its folders start, open where it says nothing.
 * A row is kept by its root and path, so a press on one survives a read that changes only its counts.
 * A root or a folder of the tree folds as a list panel's row holding rows does: from its chevron, or a press anywhere on it; what is folded or opened by hand is kept by its path, and handed in and told back (`useFolds`, `onFolds`), so the panel keeps it where it likes.
 */

/** How soon a second press on the same row counts as a double click, about what a desktop's own setting defaults to. */
const DOUBLE_CLICK_MS = 500;

/** How the list is drawn, as the panel's views name them. */
export type FilesView = 'flat' | 'tree';

/** A file as the list draws it: its path from its root, the letter that leads its row in its tone, what its row says at its end, asked only for a row drawn, and its tooltip. */
export interface ListedFile {
  path: string;
  letter: string;
  tone: Tone;
  trail: () => Node[];
  tooltip: string;
  /** Its row reads quieter than the others'. */
  quiet?: boolean;
}

/** A root as the list draws it: its row, and its files under it. */
export interface ListSection {
  /** Its folder, which keys its row, its folds and the files in it, and is its row's tooltip. */
  path: string;
  name: string;
  /** It starts folded: it is folded until it is opened by hand, while it is not folded by hand. */
  folded: boolean;
  /** Its row reads quieter than the others'. */
  quiet: boolean;
  /** What its row says between its name and its trail. */
  marks: HTMLElement[];
  trail: Node[];
  /** The button at its row's end; none for a root with nothing to pick. */
  kebab: HTMLButtonElement | null;
  files: readonly ListedFile[];
  /** Folders the tree draws beyond those its files are in, such as one not read yet or an empty one. */
  folders?: readonly ListedFolder[];
  /** Its folders start folded, rather than open. */
  foldersFolded?: boolean;
}

/** A folder the tree draws whether or not a file is listed in it. */
export interface ListedFolder {
  /** Its path from its root. */
  path: string;
  /** Its row reads quieter than the others'. */
  quiet?: boolean;
  /** What its row says at its end; the files under it counted where it says nothing of its own. */
  trail?: Node[];
  /** Its tooltip; its path where it has none. */
  tooltip?: string;
}

/** A file of the list, by the root it is in and its path there. */
export interface Placed {
  root: string;
  path: string;
}

interface Row {
  card: HTMLElement;
  line: HTMLElement;
  lead: HTMLElement;
  title: HTMLElement;
  trail: HTMLElement;
  /** A folder's chevron. */
  fold: HTMLButtonElement;
}

/** A folder of the tree: the folders and files directly in it, and what its section says of it, where it says anything. */
interface Folder {
  folders: Map<string, Folder>;
  files: ListedFile[];
  listed?: ListedFolder;
}

export class FileList {
  readonly el = element('div', 'list-body compact explorer-files');
  private readonly rows = new Keyed<Row>((row) => row.card);
  /** Each root's block of rows, inside its index line, by the root's path. */
  private readonly blocks = new Keyed<HTMLElement>((block) => block);
  /** The roots and folders folded (true) or opened (false) by hand, by root and path, a root's own path empty; one not in it is as it starts. */
  private folds: Record<string, boolean> = {};
  /** Whether each root and folder drawn last starts folded, by its key, which a press on its row reads, since the row outlives a draw. */
  private readonly starts = new Map<string, boolean>();
  /** What was drawn last, which a fold draws again. */
  private drawn: { sections: readonly ListSection[]; view: FilesView; picked: Placed | null } = { sections: [], view: 'flat', picked: null };
  /** The files in the order their rows stand, folded ones left out. */
  private shown: Placed[] = [];

  /** Told after every draw, so what speaks of the folds, such as a collapse-all, keeps up with a fold made on a row. */
  onDraw: (() => void) | null = null;

  /** Told what is folded and opened by hand whenever a press changes it. */
  onFolds: ((folds: Readonly<Record<string, boolean>>) => void) | null = null;

  /** The last press on a file's row, so a second one on it soon after counts as a double click. */
  private lastPress: { key: string; at: number } | null = null;

  /** `pick` is a press on a file's row, `keep` set for a double click; `combined` says whether the tree puts a chain of single folders on one row. */
  constructor(
    private readonly pick: (file: Placed, keep: boolean) => void,
    private readonly combined: () => boolean,
  ) {}

  /**
   * A press on a file's row, or the second of a double click on it.
   * Told apart here rather than by the browser's `dblclick`: the first press can open the Editor, which moves the list as the layout makes room, and a row moved between the two presses gets no `dblclick`.
   */
  private press(file: Placed, event: MouseEvent): void {
    // When the press happened, not when it was handled: the first press's own work can hold the second one's handler back.
    const now = event.timeStamp;
    const key = `${file.root}\n${file.path}`;
    const second = this.lastPress?.key === key && now - this.lastPress.at < DOUBLE_CLICK_MS;
    this.lastPress = second ? null : { key, at: now };
    this.pick(file, second);
  }

  /** Draw `sections` as `view` says, `picked` marked as the one on show, each row's place and words set again and nothing else rebuilt. */
  draw(sections: readonly ListSection[], view: FilesView, picked: Placed | null): void {
    this.drawn = { sections, view, picked };
    this.shown = [];
    this.starts.clear();
    const placed: HTMLElement[] = [];
    for (const root of sections) {
      const { files } = root;
      placed.push(this.rootRow(root));
      if (this.rootFolded(root)) continue;
      const block = this.blocks.draw(root.path, () => element('div', 'members-rail explorer-members'));
      placeChildren(block, view === 'flat' ? files.map((file) => this.fileRow(root.path, file, 0, true)) : this.treeRows(root));
      placed.push(block);
    }
    placeChildren(this.el, placed);
    this.rows.sweep();
    this.blocks.sweep();
    this.onDraw?.();
  }

  /** The files in the order their rows stand, what stepping from file to file follows. */
  order(): readonly Placed[] {
    return this.shown;
  }

  /** Bring a root's row to the top of the list, unfolded, and flash it, as a jump to a group does in the session list. */
  reveal(rootPath: string): void {
    const key = foldKey(rootPath, '');
    const root = this.drawn.sections.find((each) => each.path === rootPath);
    if (root && this.rootFolded(root)) this.setFolds({ ...this.folds, [key]: false });
    const row = this.rows.find(`explorer-root\n${key}`);
    if (!row) return;
    // Only the list scrolls, as the session list's jump scrolls only the list.
    this.el.scrollTop += row.card.getBoundingClientRect().top - this.el.getBoundingClientRect().top;
    flash(row.card);
  }

  /**
   * Where the topmost row in view sits: its root, and in the tree the folders that hold it, from the root down, since a flat row names its folders itself; null while that row is a root's own, there is none, or the list is not laid out.
   * What the path over the list says, as the list scrolls.
   */
  topPlace(): { root: string; folders: string[] } | null {
    const top = this.el.getBoundingClientRect().top;
    for (const card of this.el.querySelectorAll<HTMLElement>('.list-row')) {
      if (card.getBoundingClientRect().bottom <= top + 1) continue;
      const { root, within } = card.dataset;
      if (root === undefined || within === undefined) return null;
      return { root, folders: within && this.drawn.view === 'tree' ? within.split('/') : [] };
    }
    return null;
  }

  /** Bring the row of `root`, or of the folder `folders` names in it, to the top of the list and flash it; a folder drawn on one row with the ones it holds is that row. */
  scrollToPlace(root: string, folders: readonly string[]): void {
    const path = folders.join('/');
    let card: HTMLElement | undefined;
    for (const each of this.el.querySelectorAll<HTMLElement>('.list-row')) {
      if (each.dataset.root !== root) continue;
      const own = each.dataset.path;
      if (path === '' ? own === undefined && each.dataset.within === undefined : own === path || own?.startsWith(`${path}/`)) {
        card = each;
        break;
      }
    }
    if (!card) return;
    this.el.scrollTop += card.getBoundingClientRect().top - this.el.getBoundingClientRect().top;
    flash(card);
  }

  /** Take `folds` as what is folded and opened by hand, without telling `onFolds` or drawing: for the panel to hand in what it keeps. */
  useFolds(folds: Readonly<Record<string, boolean>>): void {
    this.folds = { ...folds };
  }

  /** Whether `root` is folded: as folded or opened by hand, else as it starts. */
  private rootFolded(root: ListSection): boolean {
    return this.folds[foldKey(root.path, '')] ?? root.folded;
  }

  /** Whether the folder at `key` in `root` is folded: as folded or opened by hand, else as the root's folders start. */
  private folderFolded(root: ListSection, key: string): boolean {
    return this.folds[key] ?? root.foldersFolded === true;
  }

  /** Fold `key` if it is open, else open it. */
  private toggle(key: string): void {
    this.setFolds({ ...this.folds, [key]: !(this.folds[key] ?? this.starts.get(key) ?? false) });
  }

  /** Keep `folds` as what is folded and opened by hand, tell `onFolds`, and draw again. */
  private setFolds(folds: Record<string, boolean>): void {
    this.folds = folds;
    this.onFolds?.(folds);
    this.draw(this.drawn.sections, this.drawn.view, this.drawn.picked);
  }

  /** A root's row: its name, its marks, its trail, and its kebab at the end. */
  private rootRow(root: ListSection): HTMLElement {
    const row = this.foldingRow('explorer-root', foldKey(root.path, ''), root.name, 0, root.folded);
    row.card.dataset.root = root.path;
    row.card.classList.toggle('quiet', root.quiet);
    row.title.replaceChildren(span('list-text', root.name));
    row.title.title = root.path;
    row.trail.replaceChildren(...root.trail);
    placeChildren(row.line, [row.fold, row.title, ...root.marks, row.trail, ...(root.kebab ? [root.kebab] : [])]);
    return row.card;
  }

  /** A root's tree: each folder before what it holds, then the files; with the folders option `combined`, a chain of folders that each hold only the next one on one row, as a file tree compacts them. */
  private treeRows(root: ListSection): HTMLElement[] {
    const out: HTMLElement[] = [];
    const walk = (folder: Folder, path: string, depth: number): void => {
      for (const { full, label, inner } of foldersIn(folder, path, this.combined())) {
        out.push(this.folderRow(root, full, label, inner, depth));
        if (!this.folderFolded(root, foldKey(root.path, full))) walk(inner, full, depth + 1);
      }
      for (const file of [...folder.files].sort((a, b) => a.path.localeCompare(b.path))) out.push(this.fileRow(root.path, file, depth, false));
    };
    walk(treeOf(root), '', 0);
    return out;
  }

  /** Whether every root is folded, so a collapse-all offers to open them again. */
  allFolded(): boolean {
    const { sections } = this.drawn;
    return sections.length > 0 && sections.every((root) => this.rootFolded(root));
  }

  /** Whether there is a root to fold. */
  hasRoots(): boolean {
    return this.drawn.sections.length > 0;
  }

  /**
   * Fold every root and, in the tree, every folder its read lists now, so a root opened after shows its folders folded; or open every one of them, a root that starts folded included.
   * As the session list's collapse-all, in All, folds the groups with their projects.
   */
  foldAll(fold: boolean): void {
    // Opened, every root is opened by hand, so one that starts folded stays open, and every folder is as it starts, open.
    if (!fold) {
      this.setFolds(Object.fromEntries(this.drawn.sections.map((root) => [foldKey(root.path, ''), false])));
      return;
    }
    const folds = { ...this.folds };
    for (const root of this.drawn.sections) {
      folds[foldKey(root.path, '')] = true;
      if (this.drawn.view !== 'tree') continue;
      const walk = (folder: Folder, path: string): void => {
        for (const { full, inner } of foldersIn(folder, path, this.combined())) {
          folds[foldKey(root.path, full)] = true;
          walk(inner, full);
        }
      };
      walk(treeOf(root), '');
    }
    this.setFolds(folds);
  }

  private folderRow(root: ListSection, path: string, label: string, folder: Folder, depth: number): HTMLElement {
    const row = this.foldingRow('explorer-folder', foldKey(root.path, path), label, depth, root.foldersFolded === true);
    placeRow(row.card, root.path, parentOf(path), path);
    row.card.classList.toggle('quiet', folder.listed?.quiet === true);
    // In the isolated span a file's name sits in too, or the row's right-to-left cut moves a leading dot, `.claude`, to its end.
    row.title.replaceChildren(span('list-text', label));
    row.title.title = folder.listed?.tooltip ?? path;
    row.trail.replaceChildren(...(folder.listed?.trail ?? [document.createTextNode(String(count(folder)))]));
    placeChildren(row.line, [row.fold, row.title, row.trail]);
    return row.card;
  }

  /** A row that folds what it holds, a root's or a folder's, kept by `key`, `starts` saying whether it starts folded: its chevron and a press anywhere on it fold and unfold it, and it says which it would do. */
  private foldingRow(kind: string, key: string, label: string, depth: number, starts: boolean): Row {
    const row = this.rows.draw(`${kind}\n${key}`, () => {
      const built = this.build(kind);
      built.card.classList.remove('still');
      built.fold.addEventListener('click', (event) => {
        event.stopPropagation();
        this.toggle(key);
      });
      built.card.addEventListener('click', () => this.toggle(key));
      return built;
    });
    this.starts.set(key, starts);
    const open = !(this.folds[key] ?? starts);
    setFolded(row.fold, !open);
    row.fold.setAttribute('aria-expanded', String(open));
    row.fold.setAttribute('aria-label', open ? `Fold ${label}` : `Unfold ${label}`);
    row.card.style.setProperty('--depth', String(depth));
    return row;
  }

  private fileRow(rootPath: string, file: ListedFile, depth: number, flat: boolean): HTMLElement {
    const placed: Placed = { root: rootPath, path: file.path };
    const row = this.rows.draw(`file\n${foldKey(rootPath, file.path)}`, () => {
      const built = this.build('explorer-file');
      built.card.classList.remove('still');
      // Pressed anywhere on the row, as a file tree is, rather than on one part as a session row or a list panel's row is (decided 2026-12-02).
      built.card.addEventListener('click', (event) => this.press(placed, event));
      return built;
    });
    this.shown.push(placed);
    placeRow(row.card, rootPath, parentOf(file.path), null);
    const picked = this.drawn.picked?.root === rootPath && this.drawn.picked.path === file.path;
    row.card.classList.toggle('picked', picked);
    row.card.classList.toggle('quiet', file.quiet === true);
    row.card.setAttribute('aria-current', String(picked));
    row.card.style.setProperty('--depth', String(depth));
    row.lead.className = `list-lead tone-${file.tone}`;
    row.lead.textContent = file.letter;
    row.title.replaceChildren(pathText(file.path, flat));
    row.title.title = file.tooltip;
    row.trail.replaceChildren(...file.trail());
    placeChildren(row.line, [row.lead, row.title, row.trail]);
    return row.card;
  }

  private build(kind: string): Row {
    const { card, content, title } = listCard(`list-row still ${kind}`);
    const line = element('div', 'list-line');
    title.className = 'card-title cut-start';
    content.replaceChildren(line);
    const fold = element('button', 'icon-btn compact list-fold');
    fold.type = 'button';
    return { card, line, lead: element('span'), title, trail: element('span', 'list-trail'), fold };
  }
}

/** The folders that hold `path`, joined, empty at a root's top. */
function parentOf(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf('/')));
}

/** Say on a row which root it is in, the folders that hold it, and, for a folder's row, its own path, for the path over the list to read and to scroll to. */
function placeRow(card: HTMLElement, root: string, within: string, path: string | null): void {
  card.dataset.root = root;
  card.dataset.within = within;
  if (path === null) delete card.dataset.path;
  else card.dataset.path = path;
}

/** A root's or folder's key among the folded ones: the root, then the path in it, empty for the root itself. */
export const foldKey = (root: string, path: string): string => `${root}\n${path}`;

/** The folders and files of `section`, as a tree by their paths: the folders its files are in, and those it lists of its own. */
function treeOf(section: ListSection): Folder {
  const root: Folder = { folders: new Map(), files: [] };
  const folderAt = (parts: readonly string[]): Folder => {
    let at = root;
    for (const part of parts) {
      const next = at.folders.get(part) ?? { folders: new Map(), files: [] };
      at.folders.set(part, next);
      at = next;
    }
    return at;
  };
  for (const folder of section.folders ?? []) folderAt(folder.path.split('/')).listed = folder;
  for (const file of section.files) folderAt(file.path.split('/').slice(0, -1)).files.push(file);
  return root;
}

/** The folders directly in `folder`, by name, each as the tree draws its row: its full path from the root, its label, and what it holds; with `merge`, a chain of folders that each hold only the next is one of them. */
function foldersIn(folder: Folder, path: string, merge: boolean): { full: string; label: string; inner: Folder }[] {
  return [...folder.folders].sort(([a], [b]) => a.localeCompare(b)).map(([name, held]) => {
    let label = name;
    let inner = held;
    for (let only = merge ? soleFolder(inner) : null; only; only = soleFolder(inner)) {
      label = `${label}/${only[0]}`;
      inner = only[1];
    }
    return { full: path ? `${path}/${label}` : label, label, inner };
  });
}

/** The one folder a folder holds when it holds that and nothing else, which the tree puts on its row. */
function soleFolder(folder: Folder): [string, Folder] | null {
  if (folder.files.length || folder.folders.size !== 1) return null;
  return [...folder.folders][0] ?? null;
}

/** A folder's count: every file under it. */
function count(folder: Folder): number {
  let n = folder.files.length;
  for (const held of folder.folders.values()) n += count(held);
  return n;
}

/** A span of `text` in the class given. */
export function span(className: string, text: string): HTMLElement {
  const el = element('span', className);
  el.textContent = text;
  return el;
}

/** A file's name, after its folder, muted, in the flat list, where a column of paths then scans by name; the tree shows the name alone, its folder being the row above. */
function pathText(path: string, flat: boolean): HTMLElement {
  const cut = path.lastIndexOf('/');
  const text = element('span', 'list-text');
  if (flat && cut >= 0) text.append(span('explorer-folder-part', path.slice(0, cut + 1)), path.slice(cut + 1));
  else text.textContent = path.slice(cut + 1);
  return text;
}
