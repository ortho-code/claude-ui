import { DEFAULT_DIFF_PICKS, type DiffFile, type DiffPicks, type DiffQuestion, type DiffSummary, type ExplorerScope, type TouchedFile } from '../../../../shared/diff/types';
import { questionOf, scopeOf, setOnTheirOwn, withQuestion, withReadHidden, withRootQuestion, withScope } from '../../../../shared/diff/picks';
import type { SessionSummary } from '../../../../shared/types';
import { store } from '../../../state/app';
import { sessionById } from '../../../state/views';
import type { StepFile } from '../../../../shared/editor/refs';
import { editorTabsOnShow, openInEditor, shownTab } from '../../../state/editor-tabs';
import type { MountedPanel, PanelHost, PanelView } from '../../contract';
import type { PanelSlot } from '../../layout';
import { CWD_OPTION, optionsOf, type OptionDecl, type OptionsDecl } from '../../options';
import { checkoutReads, type ChangesRead } from '../../checkout-reads';
import { NO_CONTEXT, RunGate, prepare, resolveContext, runKey } from '../../run';
import { Driven, GateDriver } from '../../gate-driver';
import { element } from '../../../ui/dom';
import type { MenuItem } from '../../../ui/menu';
import { FileList, type FilesView, type Placed } from './files';
import { ChangedRows } from './changed-rows';
import { joined, SessionScope, SHELL_WRITES } from './session-scope';
import { openPath } from '../../open-path';
import { PathLine } from './path-line';
import { explorerRoots, type ExplorerRoot, type NestedRepository } from './roots';
import { QUESTION_NAMES, rootMenu } from './questions';
import { Toolbar } from './toolbar';
import { pickBase } from './base-picker';
import './panel.css';

/**
 * The Explorer, as a flat list or a tree: under Changed the files that changed in the checkouts it shows, each checkout for one of three questions, the panel's or one it is set to on its own; under This session the files the session on show read or changed with claude's file tools (`SessionScope`).
 * A press on a file of Changed opens its diff in the Editor, a preview there unless it was a double click, with the list's order to step through; one of This session opens as a path the session names does (`openPath`); the row of the file the Editor shows is marked.
 * Each scope has a list of its own, so its folds stay as they were left when the other is shown.
 *
 * WHEN IT READS, through the gate every panel that runs something goes through (`RunGate`): on first being shown, on Refresh, on a context change once it has read, shown or not, and when the session on show ends a turn, so the list catches up while you work beside it.
 * It reads through the window's one set of checkout reads (`checkoutReads`), and follows each checkout git answered for there, for that checkout's question: the checkout's working tree changing, or another reader's read of the same checkout and question, redraws it too, unasked.
 * Each read checks the panel first (`prepare`), so it reads where the header says it looks.
 */

/** How the tree draws a chain of folders that each hold only the next: a row per folder (`separate`, the default), or the chain on one row (`combined`). */
const FOLDERS_OPTION: OptionDecl = { name: 'folders', kind: 'choice', values: ['separate', 'combined'] };

export const EXPLORER_OPTIONS: OptionsDecl = { name: 'explorer', options: [CWD_OPTION, FOLDERS_OPTION], exactlyOne: [] };

/** The list's two views, which the panel's header switches between and the app keeps per panel, as a list panel's are. */
const VIEWS: PanelView[] = [
  { id: 'flat', label: 'Flat list', icon: 'list' },
  { id: 'tree', label: 'File tree', icon: 'tree' },
];

/** How long the session on show has to stay as it is before a turn's end reads the list again, so the changes of one moment, its status and what it wrote, are one read. */
const SETTLE_MS = 2_000;

/** What the list says in place of files, by question, when there are none. */
const NOTHING: Record<DiffQuestion, (summary: DiffSummary) => string> = {
  since: (summary) => `Nothing changed since ${summary.base?.ref ?? 'the base'}.`,
  unpushed: () => 'Nothing to push.',
  uncommitted: () => 'Nothing uncommitted.',
};

/** What the list says in place of files when there are none and its checkouts answer different questions. */
const NOTHING_MIXED = 'Nothing changed for the questions picked.';

export class ExplorerPanel extends Driven implements MountedPanel {
  readonly el = element('div', 'panel-body explorer-panel');
  private readonly note = element('p', 'pane-placeholder explorer-note');
  private readonly lists: Record<ExplorerScope, FileList> = {
    changed: new FileList(
      (file, keep) => this.pickFile(file, keep),
      () => optionsOf(this.slot.entry).folders === 'combined',
    ),
    session: new FileList(
      (file, keep) => void openPath(joined(file.root, file.path), keep),
      () => optionsOf(this.slot.entry).folders === 'combined',
    ),
  };
  /** What the session on show read and changed, as This session lists it. */
  private readonly session = new SessionScope();
  private readonly changed = new ChangedRows({
    answers: (root) => questionOf(this.picks, root),
    own: (root) => this.picks.roots?.[root] ?? null,
    items: (root) => {
      const summary = summaryOf(this.reads.get(root));
      return rootMenu(this.picks.question, this.picks.roots?.[root] ?? null, summary, (question) => this.pickRootQuestion(root, question), () => this.changeBase(summary));
    },
  });
  private readonly toolbar: Toolbar;
  /** Where the topmost row in view sits, over the list. */
  private readonly path = new PathLine((root, folders) => this.list().scrollToPlace(root, folders));
  private readonly gate: RunGate;
  private readonly stopWatchingSessions: () => void;
  private readonly stopWatchingEditor: () => void;
  private picks: DiffPicks = DEFAULT_DIFF_PICKS;
  /** The first root's summary, which the toolbar and the note under the list speak of. */
  private summary: DiffSummary | null = null;
  /** The roots of the latest read, in their order; none before it, and after one git refused in a folder with no repository inside it either. */
  private roots: ExplorerRoot[] = [];
  /** Each root's latest read, by its path. */
  private reads = new Map<string, ChangesRead>();
  /** The question each root's latest read answers, by its path, which a file opened from it carries until the next read lands. */
  private readFor = new Map<string, DiffQuestion>();
  /** Why main could not say what the session on show touched; null otherwise. */
  private sessionFailure: string | null = null;
  /** Why git refused the folder the panel looks in, as git said it, where nothing inside it is a repository either; null otherwise. */
  private failure: string | null = null;
  /** Whether the panel passed its last check; null until the first has answered. */
  private runnable: boolean | null = null;
  /** Each root it follows, by its path: the question it follows it for, which the read drawn for it answers, and how to stop. */
  private readonly following = new Map<string, { question: DiffQuestion; stop: () => void }>();
  /** The checkout the latest read looked in, or the folder, where that is no checkout. */
  private dir: string | null = null;
  /** The folder the latest read asked about and the checkout git answered for, so the next read of that folder asks that checkout's own question at once. */
  private answered: { dir: string; root: string } | null = null;
  protected readonly driver: GateDriver;
  private disposed = false;
  /** The status of the session on show, last seen; undefined before the first look, so the first is no change. */
  private sessionStatus: string | null | undefined;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly slot: PanelSlot,
    private readonly host: PanelHost,
  ) {
    super();
    this.toolbar = new Toolbar(
      () => this.panelQuestion(),
      () => this.toolbarSummary(),
      () => this.ownRoots().length,
      (question) => this.pickQuestion(question),
      () => this.jumps(),
      {
        all: () => this.list().allFolded(),
        any: () => this.list().hasRoots(),
        toggle: () => this.list().foldAll(!this.list().allFolded()),
      },
      () => this.changeBase(this.toolbarSummary()),
      {
        current: () => scopeOf(this.picks),
        pick: (scope) => this.pickScope(scope),
        readShown: () => this.picks.readHidden !== true,
        toggleRead: () => this.keepPicks(withReadHidden(this.picks, this.picks.readHidden !== true), false),
      },
    );
    for (const list of Object.values(this.lists)) this.wireList(list);
    this.el.append(this.toolbar.el, this.path.el, this.lists.changed.el, this.lists.session.el, this.note);
    this.lists.session.el.hidden = true;
    this.gate = new RunGate(
      // This session lists the session on show's files, so a switch of session is a change of context there even where the folder stays the same.
      () => `${runKey(optionsOf(this.slot.entry).cwd, resolveContext(this.host.where()))}${scopeOf(this.picks) === 'session' ? `\n${this.host.where().tab?.id ?? ''}` : ''}`,
      (number) => void this.read(number),
    );
    this.driver = new GateDriver(this.gate, { check: () => this.check(), runnable: () => this.runnable });
    this.stopWatchingSessions = host.watchSessions(() => this.sessionsMoved());
    this.stopWatchingEditor = store.watch(['editorTabs', 'tabs', 'activeTab'], () => this.editorMoved());
    host.setViews(VIEWS);
    this.say('Counting the changed files…');
    void this.loadPicks();
    // Checked at once rather than on first show, so a panel behind another already wears `alert` on its rail.
    void this.check();
  }

  unmount(): void {
    this.disposed = true;
    this.gate.stop();
    this.unfollow();
    this.stopWatchingSessions();
    this.stopWatchingEditor();
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
  }

  /** Keep the path over the list and the collapse-all up with `list` as it draws and scrolls. */
  private wireList(list: FileList): void {
    list.onDraw = () => {
      this.toolbar.drawFolds();
      this.placePath();
    };
    // Once a frame at most, however fast the list scrolls.
    let queued = false;
    list.el.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        this.placePath();
      });
    });
    // A list drawn while the panel was out of sight measured nothing, and a narrower or wider one fits its path differently.
    new ResizeObserver(() => this.placePath()).observe(list.el);
  }

  /** The list of the scope on show. */
  private list(): FileList {
    return this.lists[scopeOf(this.picks)];
  }

  /** The picks kept for this panel, once its data has been read; a list read before then with another scope, or other questions, is read again. */
  private async loadPicks(): Promise<void> {
    const kept = (await window.claudeUi.getPanelData(this.slot.key)).diff;
    if (this.disposed || !kept) return;
    const asked = this.picks;
    this.picks = kept;
    this.toolbar.draw();
    this.showList();
    if (scopeOf(kept) !== scopeOf(asked) || (this.roots.length && this.roots.some((root) => questionOf(kept, root.path) !== questionOf(asked, root.path)))) this.gate.refresh();
  }

  /** The toolbar's pick: every checkout answers `question`, those set on their own included. */
  private pickQuestion(question: DiffQuestion): void {
    if (question === this.picks.question && !this.picks.roots) return;
    this.keepPicks(withQuestion(this.picks, question));
  }

  /** The scope menu's pick: list `scope`, read for it at once. */
  private pickScope(scope: ExplorerScope): void {
    if (scope === scopeOf(this.picks)) return;
    this.keepPicks(withScope(this.picks, scope), false);
    this.showList();
    // What the list held when last shown may be another session's, or old: it waits empty for the read.
    this.list().draw([], this.view(), null);
    this.host.setCount(null);
    this.say(scope === 'session' ? 'Reading what this session did…' : 'Counting the changed files…');
    this.gate.refresh();
  }

  /** Show the list of the scope picked, and only that one. */
  private showList(): void {
    for (const [scope, list] of Object.entries(this.lists)) list.el.hidden = scope !== scopeOf(this.picks);
  }

  /** A checkout's own pick: `question` for the checkout at `root` alone, or the panel's again for null. */
  private pickRootQuestion(root: string, question: DiffQuestion | null): void {
    if ((this.picks.roots?.[root] ?? null) === question) return;
    this.keepPicks(withRootQuestion(this.picks, root, question));
  }

  /** Keep `picks`, and read again for them, or with `read` false only draw again, for a pick that asks nothing new of main. */
  private keepPicks(picks: DiffPicks, read = true): void {
    this.picks = picks;
    void window.claudeUi.setDiffPicks(this.slot.key, picks);
    this.toolbar.draw();
    if (read) this.gate.refresh();
    else this.draw(this.failure);
  }

  /** Pick the base of the checkout `summary` was read from; once one is kept or cleared, every checkout followed in the window is read again, since a project's base reaches every checkout of its repository and the working trees did not change. */
  private changeBase(summary: DiffSummary | null): void {
    if (!summary) return;
    void pickBase(summary).then((kept) => (kept ? checkoutReads.readAgain() : undefined));
  }

  /** The panel's question as the toolbar says it: Mixed while any checkout it shows is set to a question of its own, as its row then says. */
  private panelQuestion(): DiffQuestion | 'mixed' {
    return this.ownRoots().length ? 'mixed' : this.picks.question;
  }

  /** The checkouts it shows that are set to a question of their own. */
  private ownRoots(): string[] {
    return setOnTheirOwn(this.picks, this.roots.map((root) => root.path));
  }

  /** What the toolbar measures from and counts: the checkout the panel looks in, while it is the only one; with more, each checkout's own menu says it, since the toolbar's pick sets them all. */
  private toolbarSummary(): DiffSummary | null {
    return this.roots.length > 1 ? null : this.summary;
  }

  /** Open the file pressed in the Editor, with the list's order, across its roots, to step through. */
  private pickFile(pressed: Placed, keep: boolean): void {
    const steps = this.lists.changed.order().flatMap((placed) => this.stepOf(placed) ?? []);
    const step = this.stepOf(pressed);
    if (!step) return;
    openInEditor({ kind: 'checkout', root: step.root, file: step.file, diff: { question: step.question, against: step.against }, files: steps }, keep);
  }

  /** A file of the list as the Editor steps through it, for the question its root's drawn read answers; null where that root has no comparison to make. */
  private stepOf(placed: Placed): StepFile | null {
    const read = this.reads.get(placed.root);
    const question = this.readFor.get(placed.root);
    if (read?.kind !== 'summary' || !read.summary.against || !question) return null;
    const file = read.summary.files.find((each) => each.path === placed.path);
    return file ? { root: placed.root, question, against: read.summary.against, file } : null;
  }

  /** The file the Editor shows for the tab on show, as the list on show places it: under Changed a checkout's file, by its root and path; under This session any file it lists. */
  private picked(): Placed | null {
    const shown = shownTab(editorTabsOnShow())?.ref;
    if (scopeOf(this.picks) === 'changed') return shown?.kind === 'checkout' ? { root: shown.root, path: shown.file.path } : null;
    const file = shown?.kind === 'checkout' ? joined(shown.root, shown.file.path) : shown?.kind === 'session' ? shown.path : null;
    return file === null ? null : this.session.placed(file);
  }

  /** The Editor's tabs changed: mark the row it shows. */
  private editorMoved(): void {
    if (this.roots.length || this.session.any()) this.drawRows();
  }

  /** Where the toolbar's jump goes: each root, with how many files it lists, under Changed the main checkout the session changed nothing in muted, as a project heading's ungrouped sessions are. */
  private jumps(): MenuItem[] {
    if (scopeOf(this.picks) === 'session') return this.session.jumps((path) => this.lists.session.reveal(path));
    return this.roots.map((root) => ({
      label: root.name,
      count: filesOf(this.reads.get(root.path)).length,
      muted: root.reason === 'shared',
      onSelect: () => this.lists.changed.reveal(root.path),
    }));
  }

  /** Say over the list where its topmost row in view sits. */
  private placePath(): void {
    const top = this.list().topPlace();
    const name = !top ? undefined : scopeOf(this.picks) === 'session' ? this.session.nameOf(top.root) : this.roots.find((each) => each.path === top.root)?.name;
    this.path.draw(top && name !== undefined ? { root: top.root, name, folders: top.folders } : null);
  }

  /** The session whose checkouts are roots: the one on show, unless the panel has a folder of its own. */
  private rootsSession(): SessionSummary | null {
    if (optionsOf(this.slot.entry).cwd) return null;
    const id = this.host.where().tab?.id;
    return id ? sessionById(id) : null;
  }

  /** Check the options against the selection as it is now, and tell the host what is wrong and where the panel looks; null once the panel is gone. */
  private async check(): Promise<{ problems: string[]; dir: string | null } | null> {
    const { problems, run, folder } = await prepare(optionsOf(this.slot.entry), EXPLORER_OPTIONS, this.host.where());
    if (this.disposed) return null;
    this.runnable = problems.length === 0;
    this.host.setProblems(problems);
    this.host.setFolder(folder ?? null);
    return { problems, dir: run?.cwd ?? null };
  }

  /** Read the list for read `number`, checking first: the checkout the panel looks in and the repositories inside its folder, then the session's other roots; only the latest read draws, and it then follows each root it read. */
  private async read(number: number): Promise<void> {
    const picks = this.picks;
    // A checkout asked another question stops hearing the old one's reads at once, rather than once its own come back.
    this.follow(picks, false);
    const checked = await this.check();
    if (!checked || !this.gate.isLatest(number)) return;
    if (checked.problems.length || checked.dir === null) {
      this.unfollow();
      if (checked.dir === null && !checked.problems.length) this.idle();
      if (!checked.problems.length) this.gate.ended(number);
      return;
    }
    this.host.setBusy(true);
    // This session groups its files under the roots Changed reads, so it reads them too.
    const session = this.host.where().tab?.id ?? '';
    const touched = scopeOf(picks) === 'session' ? SessionScope.read(session).catch((error: unknown) => (error instanceof Error ? error.message : String(error))) : null;
    const ask = (path: string): Promise<ChangesRead> => checkoutReads.read(path, questionOf(picks, path));
    // The folder's checkout as git last named it, so a checkout set on its own is asked its own question at once.
    const named = this.answered?.dir === checked.dir ? this.answered.root : checked.dir;
    const [firstRead, inside] = await Promise.all([checkoutReads.read(checked.dir, questionOf(picks, named)), window.claudeUi.nestedRepositories(checked.dir)]);
    const insideReads = await Promise.all(inside.map(ask));
    const reads = new Map(inside.map((path, at) => [path, insideReads[at]!]));
    const nested = inside.map((path): NestedRepository => ({ path, changed: filesOf(reads.get(path)).length > 0 }));
    // A read git refused names no checkout: the repositories inside the folder are then its only roots; the whole checkout otherwise, whatever subfolder the panel looks in.
    const firstRoot = firstRead.kind === 'summary' ? firstRead.summary.root : null;
    const first = firstRoot && questionOf(picks, firstRoot) !== questionOf(picks, named) ? await ask(firstRoot) : firstRead;
    if (firstRoot) reads.set(firstRoot, first);
    const roots = explorerRoots(firstRoot, checked.dir, this.rootsSession(), nested);
    const rest = roots.filter((root) => !reads.has(root.path));
    const restReads = await Promise.all(rest.map((root) => ask(root.path)));
    const found = await touched;
    if (this.disposed || !this.gate.isLatest(number)) return;
    // The kept picks came in while this read was under way, asking some root another question or listing the other scope: read again for them rather than draw answers to the old ones.
    if (scopeOf(this.picks) !== scopeOf(picks) || roots.some((root) => questionOf(this.picks, root.path) !== questionOf(picks, root.path))) {
      this.gate.refresh();
      return;
    }
    this.host.setBusy(false);
    if (found !== null) this.keepTouched(session, found);
    rest.forEach((root, at) => reads.set(root.path, restReads[at]!));
    this.roots = roots;
    this.reads = reads;
    this.readFor = new Map(roots.map((root) => [root.path, questionOf(picks, root.path)]));
    this.dir = firstRoot ?? checked.dir;
    this.answered = firstRoot ? { dir: checked.dir, root: firstRoot } : null;
    // The toolbar and the note speak of the checkout the panel looks in, and of none where its folder is no checkout.
    this.summary = first.kind === 'summary' ? first.summary : null;
    this.follow(picks, true);
    // Git's refusal is the panel's to say only where nothing inside the folder is a repository either.
    this.draw(first.kind === 'failed' && !roots.length ? first.error : null);
    this.gate.ended(number);
  }

  /** Keep what main found session `session` touched, or why it could not say. */
  private keepTouched(session: string, found: TouchedFile[] | string): void {
    this.sessionFailure = typeof found === 'string' ? found : null;
    this.session.keep(session, typeof found === 'string' ? [] : found);
  }

  /** Let go of every root no longer among the roots or asked another question than it is followed for, and, with `start`, follow each root not yet followed, for its question. */
  private follow(picks: DiffPicks, start: boolean): void {
    const wanted = new Map(this.roots.map((root) => [root.path, questionOf(picks, root.path)]));
    for (const [path, followed] of this.following) {
      if (wanted.get(path) === followed.question) continue;
      followed.stop();
      this.following.delete(path);
    }
    if (!start) return;
    for (const [path, question] of wanted) {
      if (this.following.has(path)) continue;
      this.following.set(path, { question, stop: checkoutReads.follow(path, question, (read) => this.heard(path, read)) });
    }
  }

  /** A root's changes were read again by someone: draw them, unless they are what is drawn. */
  private heard(path: string, read: ChangesRead): void {
    if (this.disposed || this.reads.get(path) === read) return;
    this.reads.set(path, read);
    if (path !== this.roots[0]?.path || this.roots[0].reason !== 'works') {
      this.draw(this.failure);
      return;
    }
    this.summary = read.kind === 'summary' ? read.summary : null;
    this.draw(read.kind === 'failed' ? read.error : null);
  }

  private unfollow(): void {
    for (const { stop } of this.following.values()) stop();
    this.following.clear();
  }

  /** A panel that can run with nowhere to run: it says so, as a command panel does. */
  private idle(): void {
    this.unfollow();
    this.roots = [];
    this.reads.clear();
    this.summary = null;
    this.dir = null;
    this.session.keep('', []);
    this.toolbar.draw();
    for (const list of Object.values(this.lists)) list.draw([], this.view(), null);
    this.host.setCount(null);
    this.say(NO_CONTEXT);
  }

  private draw(failure: string | null): void {
    this.failure = failure;
    this.toolbar.draw();
    const session = scopeOf(this.picks) === 'session';
    this.host.setStatus((session ? this.sessionFailure : failure) ? 'fail' : null);
    // This session counts what the session changed, not what it only read.
    this.host.setCount(session ? this.session.changed() : this.roots.length ? this.listed() : null);
    this.drawRows();
  }

  /** How many files the roots list, those of a root that starts folded left out, since they are others' changes. */
  private listed(): number {
    return this.roots.filter((root) => !root.folded).reduce((sum, root) => sum + filesOf(this.reads.get(root.path)).length, 0);
  }

  /** The rows of the scope on show, the one the Editor shows marked, and what the list says under them. */
  private drawRows(): void {
    if (scopeOf(this.picks) === 'session') {
      this.drawSessionRows();
      return;
    }
    const files = this.summary?.files ?? [];
    this.lists.changed.draw(this.changed.sections(this.roots.map((root) => ({ root, read: this.reads.get(root.path) }))), this.view(), this.picked());
    const failure = this.failure;
    // The note speaks of the checkout the panel looks in, so of the question that one answers.
    const question = this.dir === null ? this.picks.question : questionOf(this.picks, this.dir);
    if (failure) this.say(`Git could not read the changes here: ${failure.replace(/\.$/, '')}.`);
    else if (!this.summary) this.say('');
    else if (question === 'since' && !this.summary.base) this.say(`No base to measure from: neither upstream nor origin has a default branch, or a develop, main or master branch, here. ${QUESTION_NAMES.unpushed} and ${QUESTION_NAMES.uncommitted} still work.`);
    else if (!files.length && this.listed() === 0) this.say(this.panelQuestion() === 'mixed' ? NOTHING_MIXED : NOTHING[question](this.summary));
    else this.say(this.summary.untrackedLeftOut ? `And ${this.summary.untrackedLeftOut} more untracked files, not listed.` : '');
  }

  /** This session's rows, grouped under the roots Changed reads, or why it lists nothing and what it never lists. */
  private drawSessionRows(): void {
    const readHidden = this.picks.readHidden === true;
    this.session.arrange(this.roots, readHidden);
    this.lists.session.draw(this.session.sections(), this.view(), this.picked());
    if (this.sessionFailure) this.say(`Could not read what this session did: ${this.sessionFailure.replace(/\.$/, '')}.`);
    else if (!this.session.any()) this.say(`No file read or changed with claude's file tools yet. ${SHELL_WRITES}`);
    else if (readHidden && this.session.changed() === 0) this.say(`No file changed with claude's file tools yet, and the files only read are hidden. ${SHELL_WRITES}`);
    // With files listed, the scope's menu says what is never listed, rather than a line under every list.
    else this.say('');
  }

  private view(): FilesView {
    return this.host.view() === 'tree' ? 'tree' : 'flat';
  }

  private say(words: string): void {
    this.note.textContent = words;
    this.note.hidden = words === '';
  }

  /** The sessions changed: when the session on show has a status it did not have before, its turn may have ended or begun, so read again once it has stayed as it is for a moment. */
  private sessionsMoved(): void {
    const id = this.host.where().tab?.id;
    const status = id ? (this.host.session(id)?.status ?? null) : null;
    const was = this.sessionStatus;
    this.sessionStatus = status;
    if (was === undefined || was === status || this.disposed) return;
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      if (this.runnable === true && this.dir !== null) this.gate.changed();
    }, SETTLE_MS);
  }
}

/** The files a read lists; none for one git refused, or none yet. */
function filesOf(read: ChangesRead | undefined): readonly DiffFile[] {
  return summaryOf(read)?.files ?? [];
}

/** A read's summary; none for one git refused, or none yet. */
function summaryOf(read: ChangesRead | undefined): DiffSummary | null {
  return read?.kind === 'summary' ? read.summary : null;
}
