import type { BaseLayers, DiffQuestion, DiffSummaryRead, FolderListing, KeptLayer, MainEnd } from '@ortho-code/claude-ui-plugin-kit';
import { linkPageOf } from '../../../src/main/plugins/page-links';
import { NO_TRANSCRIPT, readFrom } from '../../../packages/plugin-kit/src/main/history-read';
import { movedProject, seededOrder } from '../../../src/shared/sessions/grouping';
import { NO_NEEDS_YOU_TYPES } from '../../../src/shared/status/needs-you';
import { ID_PATTERN, nodeStateProblem, soundShells, withLink, withNodeChanges, type NodeState, type PanelRunEvent, type WorkingTree } from '../../../src/shared/panels';
import { type Found, pathProblem, resolvePathIn } from '../../../src/shared/helpers/path-check';
import { withHeldLink } from '../../../src/shared/links/held';
import { finishedFrom, purgedSession, clearedFinished, markedWithHistory, resolvedNeedsYou, restoredNeedsYou, settledNeedsYou, settledOfType, settledTypes } from '../../../src/shared/status/session-marks';
import { fileChanges, saveRefusal, SETTING_KEYS, settingProblem, settingsView, type SettingsView } from '../../../src/shared/config/settings';
import type { PluginsForSettings } from '../../../src/shared/plugins/settings';
import { pluginViewFiles } from '../../../src/shared/views/view';
import { withText } from '../../../src/shared/helpers/text';
import { withKeptBase } from '../../../src/shared/diff/kept';
import type { ClaudeUiApi } from '../../../src/shared/types';
import { editorUiOf } from '../../../bundled/plugins/claude-ui/editor/picks';
import type { EditorMainCalls } from '../../../bundled/plugins/claude-ui/editor/calls';
import { answerAskBy, type AppAnswers } from '../../../src/shared/plugins/app-asks';
import { mainEnd, type AppAsk, type MainMessage } from '../../../src/shared/plugins/main-protocol';
import { PLUGIN_MAIN_MESSAGE } from '../../../src/shared/plugins/window';
import type { HistoryMainCalls } from '../../../bundled/plugins/claude-ui/history/calls';
import { CONFIG_ROOT, EDITOR_PLUGIN, EXPLORER_PLUGIN, HISTORY_PLUGIN, HOME, type BridgeCall, type BridgeEvent, type BridgeEventArgs, type BridgeFixture } from './fixture';
import { packed, unpacked } from './carried';
import type { FromPage } from './plugin-mains';
import { posix } from './posix';
import { CheckoutReads, type ChangesBridge } from '../../../src/shared/checkouts/checkout-reads';

/** The stand-in's side for a check: every call the window made, and a way to fire what it subscribed to. */
export interface BridgeControl {
  calls: BridgeCall[];
  /** Every call that reached what the stand-in does not model, in order: the harness fails a check on any, whether or not the window caught the refusal. */
  unmodelled: (keyof ClaudeUiApi | keyof HistoryMainCalls)[];
  /** A read of settings.json as main makes one, numbered after every read so far: what main sends when it tells of a change, or one a check holds back to send late. */
  readSettings(): SettingsView;
  /** Call every callback the window subscribed with `name`; answers how many there were, so a check can tell a fired event from one nobody listens to. */
  emit<K extends BridgeEvent>(name: K, ...args: BridgeEventArgs<K>): number;
  /**
   * Hold every answer to `name` from now on until `release(name)`, for a check of what lands while main is still working: each is worked out when it is called, as main answers from what it has at that moment, and handed over on release, in the order they were called.
   */
  hold(name: BridgeCall['name']): void;
  /** Hand over what `hold` kept, in the order the calls were made, or `last first`, as main can answer an async call that finished sooner, such as a look at the disk. */
  release(name: BridgeCall['name'], order?: 'called' | 'last first'): void;
  /** Hand the window what `plugin`'s main code sent over its port numbered `port`, packed (`carried.ts`). */
  fromMain(plugin: string, port: number, message: unknown): void;
  /** Answer what `plugin`'s main code asks the app, as main does, a refusal by its message. */
  answerAsk(plugin: string, ask: Pick<AppAsk, 'method' | 'args'>): Promise<{ value: unknown } | { refused: string }>;
}

declare global {
  interface Window {
    /** Set by the harness before anything else runs: what the stand-in answers with. */
    __claudeUiFixture: BridgeFixture;
    __claudeUiTest: BridgeControl;
    /** Tell the checks' own process, which runs the plugins' main code, of a port asked for or a message over one (`PluginMains`). */
    __claudeUiMainPort(from: FromPage): Promise<void>;
  }
}

/**
 * The main process as the window's checks see it: `window.claudeUi`, TYPED as the bridge, so a call added, renamed or reshaped in `ClaudeUiApi` fails the type check here instead of leaving a check passing against an API the app no longer has.
 * It answers from the fixture, and only where its answer is main's: a call it does not model REJECTS, naming itself, so a check that reaches one fails instead of running on an invented answer.
 * A check that needs one models it here, against what main does.
 */
export function createBridge(fixture: BridgeFixture): { api: ClaudeUiApi; control: BridgeControl } {
  const calls: BridgeCall[] = [];
  const unmodelledCalls: (keyof ClaudeUiApi | keyof HistoryMainCalls)[] = [];
  const listeners = new Map<BridgeEvent, ((...args: never[]) => void)[]>();
  // A copy, as IPC hands one: the window must not be able to reach into the fixture through what it was given.
  const answer = <T>(value: T): Promise<T> => Promise.resolve(structuredClone(value));
  const unmodelled =
    (name: keyof ClaudeUiApi | keyof HistoryMainCalls) =>
    (): Promise<never> => {
      // Written down before refusing, since the window may catch the refusal and say nothing a check would see.
      unmodelledCalls.push(name);
      return Promise.reject(new Error(`The renderer checks' stand-in does not model ${name}; model it in test/renderer/support/bridge.ts against what main does.`));
    };
  // Recorded, and nothing else: what main does with it reaches the window, if at all, as a later event, which a check fires itself.
  const sent = (): void => {};
  // What each layer of a checkout's base gives, as main tells them: the kept ones from the fixture's repository, gone where the fixture says the ref no longer resolves, and as the guess the base its own Since branched read names when that one is guessed, the fixture's stand-in for main's own guess.
  const baseLayers = (dir: string): BaseLayers => {
    const since = Object.hasOwn(fixture.diffs, dir) ? fixture.diffs[dir].since : undefined;
    const repo = fixture.bases.repoOf[dir] ?? dir;
    const kept = Object.hasOwn(fixture.bases.kept, repo) ? fixture.bases.kept[repo] : null;
    const layer = (ref: string | null | undefined): KeptLayer | null => (ref ? { ref, gone: fixture.bases.gone.includes(ref) } : null);
    const branch = since?.branch && kept && Object.hasOwn(kept.branches, since.branch) ? layer(kept.branches[since.branch]) : null;
    return { branch, project: layer(kept?.project), guess: since?.base?.source === 'convention' ? since.base.ref : null };
  };
  /**
   * What is at `path`, as main would find it: the fixture's disk (`BridgeFixture.paths`), read when asked, so a check can change it mid-run.
   * One look for every call that asks, as main has one disk.
   */
  const onDisk = (path: string): Found =>
    fixture.paths[path] ??
    (fixture.sessions.some((s) => (s.cwd === path && s.cwdExists) || (s.repoRoot === path && s.repoRootExists)) || path === fixture.pickFolder ? 'directory' : 'missing');
  const on =
    (name: BridgeEvent) =>
    (callback: (...args: never[]) => void): void => {
      listeners.set(name, [...(listeners.get(name) ?? []), callback]);
    };

  // Main's ids for the ptys it starts: a counter, and nothing the window reads into beyond each being its own.
  let terminals = 0;
  /** How many reads of settings.json main has made, which numbers each, as main's `readSettings` does. */
  let settingsReads = 0;
  // Named and made the plugins' as main's read names them (`readYourViews`, `pluginViewFiles`).
  const pluginViews = Object.entries(fixture.pluginViews).map(([plugin, files]) => pluginViewFiles(plugin, { files, unread: [] }));
  // Main keeps data only for a plugin in force, which here is one with window code (`registerPluginSessionData`).
  const inForce = (plugin: string): boolean => fixture.pluginWindows.some((window) => window.name === plugin);
  const notInForce = (plugin: string): Promise<never> => Promise.reject(new Error(`${plugin} is not in use, so nothing is kept for it.`));
  const plugins: PluginsForSettings = {
    inForce: fixture.pluginsInForce,
    notInForce: fixture.pluginsNotInForce,
    leftOut: fixture.pluginsLeftOut,
    out: [...fixture.pluginsLeftOut, ...fixture.pluginsOff.map((name) => ({ name, why: 'it is switched off in the settings' }))],
    views: { files: pluginViews.flatMap((read) => read.files), unread: pluginViews.flatMap((read) => read.unread) },
  };
  const yours = { files: fixture.yourViews.map((file) => ({ ...file, name: `views/${file.name}` })), unread: [] };
  const readSettings = (): SettingsView => settingsView(fixture.settings, ++settingsReads, fixture.bundledNeedsYou, fixture.bundledViews, yours, plugins);
  /** A pty started, claude's or a shell's, or main's refusal of one in a folder that is not there (`refuseMissing`, src/main/pty/terminal.ts), which it makes before anything is spawned. */
  const start = (cwd: string): Promise<number> => (onDisk(cwd) === 'missing' ? Promise.reject(new Error(`MISSING_CWD:${cwd}`)) : answer(++terminals));
  /** The generation of every fixture transcript's one read: main numbers each read from the start, and the window only ever compares it with the one it holds. */
  const READ = 1;

  /** A session's id from its transcript's path, as the fixture names transcripts (`session` in fixture.ts). */
  const sessionOf = (transcript: string): string => transcript.slice(transcript.lastIndexOf('/') + 1).replace(/\.jsonl$/, '');
  /** Main's reads of git: a checkout's changed files, for its checkout reads, and a folder's working tree, for them and for a panel that watches git. */
  const gitReads = {
    // Its reads of a checkout are the fixture's table in their place, read when asked, so a check can change one mid-run; a folder left out is in no working tree, which git answers with its refusal.
    // It measures Since branched from the first kept base: the branch's, then the project's, then its guess, which is the fixture's own.
    diffSummary: (dir: string, question: DiffQuestion) => {
      const summary = Object.hasOwn(fixture.diffs, dir) ? fixture.diffs[dir][question] : undefined;
      if (!summary) return answer({ kind: 'failed' as const, error: 'fatal: not a git repository (or any of the parent directories): .git' });
      const { branch, project } = baseLayers(summary.root);
      const missing = [branch, project].find((kept) => kept?.gone)?.ref ?? summary.missing;
      const base = branch && !branch.gone ? { ref: branch.ref, source: 'branch' as const } : project && !project.gone ? { ref: project.ref, source: 'project' as const } : summary.base;
      return answer({ kind: 'summary' as const, summary: { ...summary, base, missing } });
    },
    // A folder's working tree is the fixture's table, as main's look at it is for the app's panels.
    workingTree: (dir: string) => {
      if (!(dir in fixture.trees)) return answer({ kind: 'none' as const });
      const tree = fixture.trees[dir];
      return answer(typeof tree === 'string' ? { kind: 'tree' as const, fingerprint: tree } : { kind: 'failed' as const, error: tree.error });
    },
  };
  /**
   * Main's one set of reads of a checkout's changes, which a window follows under its followers' ids (src/main/checkouts/checkouts.ts): the `CheckoutReads` main runs, over the fixture's tables, its reads told to the window as main sends them.
   * Each look at git it makes is written down, and can be held, by the name main's read has, `diffSummary` or `workingTree`, as a bridge call is.
   */
  const asked = <T>(name: 'diffSummary' | 'workingTree', args: unknown[], read: () => Promise<T>): Promise<T> => {
    calls.push({ name, args: structuredClone(args) });
    return throughHold(name, read) as Promise<T>;
  };
  const checkoutGit: ChangesBridge = {
    diffSummary: (dir, question) => asked<DiffSummaryRead>('diffSummary', [dir, question], () => gitReads.diffSummary(dir, question)),
    workingTree: (dir) => asked<WorkingTree>('workingTree', [dir], () => gitReads.workingTree(dir)),
  };
  const checkouts = new CheckoutReads(() => checkoutGit);
  const following = new Map<number, () => void>();
  /** Keep a base, and read every followed checkout again, as main does once one is kept (`bases.keep` in src/main/plugins/app-asks.ts). */
  const keepBase = (repoRoot: string, branch: string | null, ref: string | null): void => {
    fixture.bases.kept = withKeptBase(fixture.bases.kept, repoRoot, branch, ref);
    void checkouts.readAgain();
  };
  /** What a plugin's main code asks the app, over the fixture's bases. */
  const appAnswers: AppAnswers = {
    'bases.kept': (repoRoot) => fixture.bases.kept[repoRoot] ?? { project: null, branches: {} },
    'bases.keep': keepBase,
  };
  /** The port each plugin's main code runs behind in the checks' own process, by the plugin's name: the last one the window asked for. */
  const mainPorts = new Map<string, { number: number; port: MessagePort }>();
  const tellRead = (id: number, read: DiffSummaryRead): void => {
    for (const callback of listeners.get('onCheckoutRead') ?? []) (callback as (id: number, read: DiffSummaryRead) => void)(id, read);
  };
  /**
   * The Editor's main code as the checks play it, since the checks have no Node to run its own: each call answered from the fixture's tables in the shape its code answers, and written down by its name as a bridge call is.
   * Its picks file is played by the fixture's `uiState.editor`: read as the Editor's main code reads its `picks.json`, and replaced by `keepPicks`.
   */
  const editorMain: EditorMainCalls = {
    // A file's diff is the fixture's, by root and path; one left out has no changes, as git says of a file that matches its base.
    diffFile: (root, _against, path) => answer(Object.hasOwn(fixture.fileDiffs, root) && Object.hasOwn(fixture.fileDiffs[root], path) ? fixture.fileDiffs[root][path] : { path, hunks: [], binary: false, mode: null, lines: null }),
    // A file's changes since a session first changed it are the fixture's, by the session its transcript is and path; one left out is a file the session never changed, shown as it is.
    sessionFileDiff: (transcript, path) => {
      const session = sessionOf(transcript);
      return answer(Object.hasOwn(fixture.sessionFiles, session) && Object.hasOwn(fixture.sessionFiles[session], path) ? fixture.sessionFiles[session][path] : { path, hunks: [], binary: false, mode: null, lines: null, start: 'unwritten' as const, gone: false, identical: false });
    },
    // A path is in the checkout of the longest folder the fixture's reads answer for that holds it, as git's top level is; any other path is in none.
    pathCheckout: (path) => {
      const root = Object.keys(fixture.diffs)
        .filter((dir) => path.startsWith(`${dir}/`))
        .reduce((longest, dir) => (dir.length > longest.length ? dir : longest), '');
      return answer(root ? { root, file: path.slice(root.length + 1) } : null);
    },
    picks: () => answer(editorUiOf(fixture.uiState.editor)),
    keepPicks: (picks) => {
      fixture.uiState = { ...fixture.uiState, editor: picks };
      return Promise.resolve();
    },
  };
  /**
   * The Explorer's main code as the checks play it, since the checks have no Node to run its own: each call answered from the fixture's tables in the shape its code answers, and written down by its name as a bridge call is.
   */
  const explorerMain = {
    // What a session's file tools touched is the fixture's, by the session its transcript is, read when asked, so a check can change it mid-run.
    touched: (transcript: string) => answer(transcript ? (fixture.touched[sessionOf(transcript)] ?? []) : []),
    // The branches it lists for a checkout, and what each would count, are the fixture's; a branch left out of the counts is one whose ask failed, as when git does not answer.
    diffBaseCandidates: (dir: string) => answer(fixture.bases.candidates[dir] ?? []),
    diffBaseLayers: (dir: string) => answer(baseLayers(dir)),
    diffBaseCount: (dir: string, ref: string) => {
      const counts = fixture.bases.counts[dir] ?? {};
      return Object.hasOwn(counts, ref) ? answer(counts[ref]) : Promise.reject(new Error('git did not answer'));
    },
    // It keeps a base for the repository the checkout is in, for the branch it has out or for the whole project, and refuses a branch's for a detached checkout; while the fixture is holding, the keep waits, unwritten, until a check lets it through.
    setDiffBase: async (dir: string, scope: 'branch' | 'project', ref: string | null) => {
      const repo = fixture.bases.repoOf[dir] ?? dir;
      const branch = Object.values(fixture.diffs[dir] ?? {})[0]?.branch ?? null;
      if (scope === 'branch' && branch === null) throw new Error('This checkout has no branch out, so a base cannot be kept for it.');
      while (fixture.bases.holding) await new Promise((resolve) => setTimeout(resolve, 20));
      keepBase(repo, scope === 'branch' ? branch : null, ref);
    },
    // The repositories inside a folder are the fixture's, by the folder, as main's last scan found them; one left out holds none, as a folder holds in most checkouts, and one not scanned yet has none known.
    knownRepositories: (dir: string) => answer(fixture.unscanned.includes(dir) ? null : (fixture.nested[dir] ?? [])),
    // A scan ends at once; what it finds is the fixture's, and a check tells that it found others (`onRepositoriesFound`).
    findRepositories: () => answer(undefined),
    // A folder's entries are the fixture's, read when asked, so a check can change one mid-run; inside an ignored folder every entry is ignored, as main marks them without asking git.
    listFolder: (dir: string, inIgnored: boolean) => {
      const listing: FolderListing = Object.hasOwn(fixture.listings, dir) ? fixture.listings[dir] : { kind: 'failed', error: `ENOENT: no such file or directory, scandir '${dir}'` };
      if (listing.kind !== 'listed' || !inIgnored) return answer(listing);
      return answer({ ...listing, entries: listing.entries.map((entry) => ({ ...entry, ignored: true })) });
    },
    // Which folders it watches is written down, as main's watch is asked; a change is told by a check (`onFolderChanged`).
    watchFolders: () => answer(undefined),
    // Every folder asked about is on disk but one the fixture says is gone.
    folders: (dirs: string[]) => answer(dirs.filter((dir) => !fixture.goneFolders.includes(dir))),
  };
  /** A port to a shipped plugin's main code as played here by `played`, each call written down before it is answered; `onOpen` is handed its end, to send from. */
  /**
   * The history's main code as the checks play it, each call answered from the fixture in the shape its code answers, and written down by its name as a bridge call is.
   * Where a read's answer starts is the kit's own rule, `readFrom`; a fixture transcript never changes after its one read, so nothing in it is ever marked as changed.
   * A session claude has not written, its transcript empty, has the empty history; a transcript the fixture has no history for needs one.
   */
  const historyMain: HistoryMainCalls = {
    history: (transcript, known, generation, copy) => {
      if (!transcript) return answer(NO_TRANSCRIPT);
      const id = sessionOf(transcript);
      // An older copy: its exchanges and the ids the current transcript lacks, read whole each time, as a copy never changes.
      if (copy !== undefined) {
        const key = `${id}:${copy}`;
        if (!(key in fixture.copies)) return unmodelled('history')();
        const held = fixture.copies[key];
        return answer({ generation: READ, from: 0, exchanges: held.exchanges, total: held.exchanges.length, notInCurrent: held.notInCurrent });
      }
      if (!(id in fixture.history)) return unmodelled('history')();
      const exchanges = fixture.history[id];
      const from = readFrom(known, exchanges.length, generation === READ, null);
      return answer({ generation: READ, from, exchanges: exchanges.slice(from), total: exchanges.length });
    },
    pins: () => answer(fixture.historyPins),
    // Its toggle (`toggled` in its main/pins.ts) for a pin the window code sends whole: it goes, or comes with when it was pinned.
    togglePin: (id, pin) => {
      if (id in fixture.historyPins) delete fixture.historyPins[id];
      else fixture.historyPins[id] = { ...pin, pinnedAt: Date.now() };
      return answer({ ...fixture.historyPins });
    },
  };
  const playedPort = (played: object, onOpen: (end: MainEnd) => void = () => undefined): MessagePort => {
    const channel = new MessageChannel();
    const end = mainEnd({ send: (message) => channel.port2.postMessage(message), listen: (heard) => (channel.port2.onmessage = (event: MessageEvent<MainMessage>) => heard(event.data)) });
    for (const [method, call] of Object.entries(played) as [BridgeCall['name'], (...args: unknown[]) => unknown][]) {
      end.handle(method, (...args) => {
        calls.push({ name: method, args: structuredClone(args) });
        return throughHold(method, () => call(...args));
      });
    }
    onOpen(end);
    return channel.port1;
  };
  /** A folder change a check tells, as the Explorer's main code sends it once its watch sees one. */
  const explorerEnds: MainEnd[] = [];
  listeners.set('onFolderChanged', [(dir: unknown) => explorerEnds.forEach((end) => end.send('folderChanged', dir))]);
  listeners.set('onRepositoriesFound', [(dir: unknown) => explorerEnds.forEach((end) => end.send('repositoriesFound', dir))]);
  const api: ClaudeUiApi = {
    listSessions: () => answer(fixture.sessions),
    // Main looks for the folder under the project's `.claude/worktrees`; here a fixture's session in it says it is there.
    worktreeExists: (repoRoot, name) => answer(fixture.sessions.some((each) => each.repoRoot === repoRoot && each.worktree === name)),
    onSessionsChanged: on('onSessionsChanged'),
    onQuitting: on('onQuitting'),
    onClaudeMissing: on('onClaudeMissing'),
    // The marks are main's own rules (src/shared/status/session-marks.ts), kept in the fixture, so a later read answers with what the change left.
    getFinished: () => answer(fixture.finished),
    // Main's finish takes each session's needs-you marks off in the same write, its reasons going to its history as finished.
    finish: (ids) => {
      if (fixture.finishFails !== null) return Promise.reject(new Error(fixture.finishFails));
      const now = Date.now();
      for (const id of ids) {
        Object.assign(fixture, settledNeedsYou(fixture, id, 'finished', now));
        fixture.finished = finishedFrom(fixture.finished, id, now);
      }
      return answer(fixture.finished);
    },
    unfinish: (ids) => {
      for (const id of ids) fixture.finished = clearedFinished(fixture.finished, id);
      return answer(fixture.finished);
    },
    // Main moves the transcript to the trash, so the listing no longer has it, forgets its status, and purges it from meta by main's own rule: its marks, its open tab and the tab to reopen on.
    // A panel row linked to it is forgotten with an event the stand-in does not fire, so that delete is main's to answer, not this.
    deleteSession: (id) => {
      if (Object.values(fixture.panelData).some((data) => Object.hasOwn(data.sessions, id))) return unmodelled('deleteSession')();
      if (fixture.deleteFails.includes(id)) return Promise.reject(new Error('the trash refused it'));
      fixture.sessions = fixture.sessions.filter((s) => s.id !== id);
      Object.assign(fixture, purgedSession(fixture, id));
      delete fixture.statuses[id];
      // Main forgets the session's part from every plugin's file, and the full read that follows a delete hands what is left.
      for (const parts of Object.values(fixture.sessionData)) delete parts[id];
      return answer(undefined);
    },
    getHeldSessions: () => answer(fixture.openSessions),
    setHeldSessions: sent,
    getRunningSessions: () => answer(fixture.runningSessions),
    getNeedsYou: () => answer(fixture.needsYou),
    // Main's read of the settings, which applies `needsYou` to what the app ships.
    getNeedsYouTypes: () => answer(readSettings().needsYouRegistry ?? NO_NEEDS_YOU_TYPES),
    onNeedsYouTypes: on('onNeedsYouTypes'),
    // Main's read of the settings, which applies `views` to what the app ships.
    getViews: () => answer(readSettings().viewsInForce ?? []),
    onViews: on('onViews'),
    getPluginLinks: () => answer(fixture.pluginLinks),
    onPluginLinks: on('onPluginLinks'),
    getPluginSessions: () => answer({ parts: fixture.sessionData, own: fixture.pluginData, fields: fixture.sessionFields, holds: fixture.pluginHolds, sorts: fixture.sessionSorts, groupings: fixture.groupings, nestings: fixture.nestings }),
    recordDecided: sent,
    keepPluginSession: (plugin, session, data) => {
      if (!inForce(plugin)) return notInForce(plugin);
      const parts = (fixture.sessionData[plugin] ??= {});
      if (data === null) delete parts[session];
      else parts[session] = structuredClone(data);
      return answer(undefined);
    },
    keepPluginData: (plugin, data) => {
      if (!inForce(plugin)) return notInForce(plugin);
      if (data === null) delete fixture.pluginData[plugin];
      else fixture.pluginData[plugin] = structuredClone(data);
      return answer(undefined);
    },
    onPluginSessions: on('onPluginSessions'),
    getPluginWindows: () => answer(fixture.pluginWindows),
    onPluginWindows: on('onPluginWindows'),
    // Main reads the plugins again and answers those with window code; a check changes the fixture's, or the files served, before the press.
    loadPluginAgain: () => answer(fixture.pluginWindows),
    onLoadPluginAgain: on('onLoadPluginAgain'),
    // What main asks for the claude-ui command, which a check fires, and hears answered in the calls.
    onPluginAsk: on('onPluginAsk'),
    answerPluginAsk: () => undefined,
    // A plugin's main-side code, run by the checks' own process as the app's host runs it (`plugin-mains.ts`); its port reaches the window as main's does.
    onPluginMainStopped: on('onPluginMainStopped'),
    getPluginWindowsLeftOut: () => answer(fixture.pluginWindowsLeftOut),
    // A plugin's windows of its own: main makes, lists, raises, titles and finds them, and relays what their code sends, on its own side; a window hears who it is, and every window the list and what is sent to it, each of which a check fires.
    openPluginWindow: () => answer(fixture.pluginWindowOpened),
    pluginWindowSelf: () => answer(fixture.pluginWindowSelf),
    pluginWindowList: () => answer(fixture.pluginWindowList),
    onPluginWindowList: on('onPluginWindowList'),
    sendPluginWindow: sent,
    onPluginWindowMessage: on('onPluginWindowMessage'),
    raisePluginWindow: sent,
    setPluginWindowTitle: sent,
    pluginWindowAt: () => answer(fixture.underPointer),
    openInMainWindow: sent,
    onOpenInMainWindow: on('onOpenInMainWindow'),
    openPluginMain: (name) => {
      if (fixture.refusedMains.includes(name)) {
        const channel = new MessageChannel();
        channel.port2.postMessage({ type: 'ended', reason: "the plugins' host stopped twice within a minute, so no plugin's main code runs until a plugin is loaded again, the plugins change or the app starts again", refused: true } satisfies MainMessage);
        window.postMessage({ [PLUGIN_MAIN_MESSAGE]: name }, '*', [channel.port1]);
        return;
      }
      if (name === EDITOR_PLUGIN || name === EXPLORER_PLUGIN || name === HISTORY_PLUGIN) {
        const port = name === EDITOR_PLUGIN ? playedPort(editorMain) : name === HISTORY_PLUGIN ? playedPort(historyMain) : playedPort(explorerMain, (end) => explorerEnds.push(end));
        window.postMessage({ [PLUGIN_MAIN_MESSAGE]: name }, '*', [port]);
        return;
      }
      if (!Object.hasOwn(fixture.pluginMains, name)) return;
      const channel = new MessageChannel();
      const number = (mainPorts.get(name)?.number ?? 0) + 1;
      mainPorts.set(name, { number, port: channel.port2 });
      void window.__claudeUiMainPort({ plugin: name, port: number });
      channel.port2.onmessage = (event: MessageEvent<MainMessage>) => void window.__claudeUiMainPort({ plugin: name, port: number, message: packed(event.data) });
      window.postMessage({ [PLUGIN_MAIN_MESSAGE]: name }, '*', [channel.port1]);
    },
    settleNeedsYouTypes: (types) => {
      Object.assign(fixture, settledTypes(fixture, types, Date.now()));
    },
    resolveNeedsYou: (resolved) => {
      Object.assign(fixture, resolvedNeedsYou(fixture, resolved, Date.now()));
    },
    settleNeedsYouOf: (ids, type, by) => {
      Object.assign(fixture, settledOfType(fixture, ids, type, by, Date.now()));
    },
    markNeedsYou: (ids, reasons) => {
      Object.assign(fixture, markedWithHistory(fixture, ids, reasons, Date.now()));
    },
    clearNeedsYou: (id, by) => {
      Object.assign(fixture, settledNeedsYou(fixture, id, by, Date.now()));
    },
    restoreNeedsYou: (id, reasons) => {
      Object.assign(fixture, restoredNeedsYou(fixture, id, reasons));
    },
    getNeedsYouSeen: () => answer(fixture.needsYouSeen),
    setNeedsYouSeen: (seen) => {
      fixture.needsYouSeen = seen;
    },
    holdSessionLink: (id, kind, url) => {
      fixture.heldLinks = withHeldLink(fixture.heldLinks, id, { kind, url });
    },
    getLastClosed: () => answer(fixture.lastClosed),
    getScheduledWhenStopped: () => answer(fixture.scheduledWhenStopped),
    setScheduledWhenStopped: sent,
    getActiveSession: () => answer(fixture.activeSession),
    setActiveSession: sent,
    getActiveProject: () => answer(fixture.activeProject),
    setActiveProject: sent,
    getUiState: () => answer(fixture.uiState),
    setUiState: sent,
    // Main's rules (src/shared/config/settings.ts) over the fixture's settings.json in place of main's read of it, numbered as main numbers its reads.
    getSettings: () => answer(readSettings()),
    // Main checks the value, refuses a save of a setting the file names more than once (`saveRefusal`), and writes what `fileChanges` says into settings.json, then reads it again for its answer; a file that does not parse it refuses to write over, as `editAppFile` words it, answering with the file as it reads.
    setSettings: (change) => {
      const view = readSettings();
      const refused = SETTING_KEYS.map((key) => (change[key] === undefined ? null : settingProblem(key, change[key]))).find((problem) => problem !== null);
      if (refused) return answer({ view, refused });
      const twice = saveRefusal(view, change);
      if (twice !== null) return answer({ view, refused: twice });
      const changes = fileChanges(view, change);
      if (changes.length > 0 && fixture.settings.status === 'unparsable') return answer({ view, refused: `${fixture.settings.name} does not parse, so it was not written: ${fixture.settings.error ?? ''}` });
      const json: Record<string, unknown> = { ...(fixture.settings.json as Record<string, unknown> | null) };
      for (const { key, value } of changes) json[key] = value;
      if (changes.length > 0) fixture.settings = { ...fixture.settings, status: 'read', error: null, json };
      return answer({ view: readSettings(), refused: null });
    },
    onSettingsChanged: on('onSettingsChanged'),
    getWindowChrome: () => answer(fixture.windowChrome),
    isWsl: () => answer(fixture.wsl),
    copiedFiles: () => answer(fixture.copiedFiles),
    windowsPath: (path) => answer(fixture.wsl ? (fixture.windowsPaths[path] ?? null) : null),
    minimizeWindow: sent,
    toggleMaximizeWindow: sent,
    closeWindow: sent,
    startWindowResize: sent,
    resizeWindowBy: sent,
    endWindowResize: sent,
    onWindowMaximized: on('onWindowMaximized'),
    getProjectNames: () => answer(fixture.projectNames),
    // Where projects sit is main's own rules too (src/shared/sessions/grouping.ts), kept in the fixture the same way.
    setProjectName: (repoRoot, name) => answer((fixture.projectNames = withText(fixture.projectNames, repoRoot, name))),
    getProjectOrder: () => answer(fixture.projectOrder),
    // Main's own rule (`seededOrder`), so a fixture need not place its projects: the listing's roots seed the order as they seed main's, new ones in front.
    seedProjectOrder: (roots) => answer((fixture.projectOrder = seededOrder(fixture.projectOrder, roots) ?? fixture.projectOrder)),
    moveProject: (repoRoot, move, shown) => answer((fixture.projectOrder = movedProject(fixture.projectOrder, repoRoot, move, shown) ?? fixture.projectOrder)),
    // Main writes the pairing to its audit log and answers nothing, deciding nothing (`recordClear` in src/main/sessions/meta-store.ts).
    recordClear: () => answer(undefined),
    pickFolder: () => answer(fixture.pickFolder),
    openExternal: sent,
    onOpenFailed: on('onOpenFailed'),
    getAllStatuses: () => answer(fixture.statuses),
    onSessionStatus: on('onSessionStatus'),
    onSessionStart: on('onSessionStart'),
    onSessionModel: on('onSessionModel'),
    onSessionScheduled: on('onSessionScheduled'),
    clearStatus: sent,
    // A claude that has started and printed nothing yet: its tab boots until a check fires `onTerminalData` for it.
    // Main's refusal of a plain resume of a session another claude runs (`refuseElsewhere`, src/main/pty/terminal.ts), made before anything is spawned, after the folder's.
    startTerminal: (cwd, launch) => {
      const found = launch.resumeSessionId && !launch.fork && !launch.despiteElsewhere ? fixture.elsewhere[launch.resumeSessionId] : undefined;
      return found && onDisk(cwd) !== 'missing' ? Promise.reject(new Error(`RUNS_ELSEWHERE:${JSON.stringify(found)}`)) : start(cwd);
    },
    // A shell that has started and printed nothing yet, in the same id space as a claude, as main's are.
    startShell: (cwd) => start(cwd),
    // What main reads off the pty is the fixture's table, by terminal id, read when asked, so a check can start a command mid-run; nothing but the shell where it names none.
    terminalForeground: (id) => answer(fixture.foreground[id] ?? null),
    onTerminalData: on('onTerminalData'),
    onTerminalExit: on('onTerminalExit'),
    sendTerminalInput: sent,
    resizeTerminal: sent,
    killTerminal: sent,
    closeTerminal: sent,
    getLayout: () => answer(fixture.layout),
    // Main's two rules, where it points and what is wrong with what is there; what is there is the fixture's table in place of main's look at the disk.
    checkPath: (value, base, must) => {
      const resolved = resolvePathIn(value, base, HOME, CONFIG_ROOT, posix);
      return answer({ path: resolved, problem: pathProblem(value, must, onDisk(resolved)) });
    },
    onLayoutChanged: on('onLayoutChanged'),
    // Main's rules (`nodeStateProblem`, `withNodeChanges`, src/shared/panels.ts) over the fixture's app file; its refusal to write over one that does not parse is main's look at the disk, so that is main's to answer, not this.
    setLayoutState: (changes) => {
      const refused = changes.map(({ field, value }) => (value === null ? null : nodeStateProblem(field, value))).find((problem) => problem !== null);
      if (refused) return answer({ refused });
      const local = fixture.layout.local;
      if (local.status === 'unparsable') return unmodelled('setLayoutState')();
      const nodes = withNodeChanges(((local.json as { nodes?: Record<string, NodeState> } | null)?.nodes ?? {}), changes);
      fixture.layout.local = { ...local, status: 'read', json: { nodes } };
      return answer({ refused: null });
    },
    // Main moves the state once and not over a file that already holds nodes, recording that it moved.
    moveLayoutState: (nodes) => {
      const local = fixture.layout.local;
      if (!local.stateMoved) {
        const held = Object.keys((local.json as { nodes?: Record<string, NodeState> } | null)?.nodes ?? {}).length > 0;
        const writes = !held && Object.keys(nodes).length > 0;
        fixture.layout.local = writes ? { ...local, status: 'read', json: { nodes }, stateMoved: true } : { ...local, stateMoved: true };
      }
      return answer({ refused: null });
    },
    runPanel: ({ entryId, token, source }) => {
      const text = 'plugin' in source ? fixture.printed[source.script] : undefined;
      if (text === undefined) return;
      const tell = (event: PanelRunEvent): void => {
        for (const callback of listeners.get('onPanelRun') ?? []) (callback as (entryId: string, token: string, event: PanelRunEvent) => void)(entryId, token, event);
      };
      // On a turn after the ask, as main's events come.
      queueMicrotask(() => {
        tell({ kind: 'output', text });
        tell({ kind: 'exit', code: 0, signal: null });
      });
    },
    stopPanel: sent,
    onPanelRun: on('onPanelRun'),
    // Main's look at the folder's git working tree is the fixture's table in its place, read when asked, so a check can change a tree mid-run; a folder left out answers `none`, the fixture's convention.
    panelTree: gitReads.workingTree,
    // A page's frame is there for a page a link of the session the fixture's plugins tell of opens in the Editor, while its file is on disk, at an address that changes with the file's time, as main's (src/main/files/page-frames.ts).
    pageFrame: (session, url) => {
      const page = linkPageOf(fixture.pluginLinks, session, url);
      if (!page) return answer({ src: null, gone: false, changed: false, linked: false });
      if (!fixture.diskFiles.includes(page.source)) return answer({ src: null, gone: true, changed: false, linked: true });
      const name = page.source.slice(page.source.lastIndexOf('/') + 1);
      return answer({ src: `claude-ui-page://fixture/${encodeURIComponent(name)}?at=${fixture.fileTimes[page.source] ?? 1}`, gone: false, changed: fixture.changedSources.includes(page.source), linked: true });
    },
    // A path a terminal prints names a file when the fixture has it on disk, read as main reads it: from the folder, or from home for `~/`.
    resolvePaths: (dir, candidates) =>
      answer(
        candidates.map((candidate) => {
          const full = candidate.startsWith('/') ? candidate : candidate.startsWith('~/') ? `${HOME}/${candidate.slice(2)}` : `${dir}/${candidate.replace(/^\.\//, '')}`;
          return fixture.diskFiles.includes(full) ? full : null;
        }),
      ),
    // Main keeps what a panel's type keeps, without reading it, in the panel's data, writing nothing for a key that is not an entry's id, and answers nothing.
    keepPanelEntry: (entryId, entry) => {
      const data = fixture.panelData[entryId] ?? { sessions: {}, lastGroup: {} };
      if (ID_PATTERN.test(entryId)) fixture.panelData[entryId] = { ...data, entry: structuredClone(entry) };
      return answer(undefined);
    },
    keepPanelSession: (entryId, session, kept) => {
      const data = fixture.panelData[entryId] ?? { sessions: {}, lastGroup: {} };
      const bySession = { ...data.bySession };
      if (kept === null) delete bySession[session];
      else bySession[session] = structuredClone(kept);
      if (ID_PATTERN.test(entryId)) fixture.panelData[entryId] = { ...data, bySession };
      return answer(undefined);
    },
    // A panel with nothing kept has no file, which main answers as empty data.
    getPanelData: (entryId) => answer(fixture.panelData[entryId] ?? { sessions: {}, lastGroup: {} }),
    // Main keeps the sound part of what it is sent (`soundShells`, src/shared/panels.ts), in the panel's data, writing nothing for a key that is not an entry's id, and answers nothing.
    // Its write also forgets the links of sessions that are gone, its look at the disk, so data naming a session the fixture does not list is main's to answer, not this.
    setPanelShells: (entryId, shells) => {
      const data = fixture.panelData[entryId] ?? { sessions: {}, lastGroup: {} };
      if (Object.keys(data.sessions).some((id) => !fixture.sessions.some((s) => s.id === id))) return unmodelled('setPanelShells')();
      if (ID_PATTERN.test(entryId)) fixture.panelData[entryId] = { ...data, shells: soundShells(shells).shells };
      return answer(undefined);
    },
    // Main records the link and the group it was filed in (`withLink`, src/shared/panels.ts), kept in the fixture, and answers with the panel's data; it pushes the same data too, which the window already has from the answer.
    // Main also forgets the links of sessions that are gone, which is its look at the disk, so a panel whose data names a session the fixture does not list is main's to answer, not this.
    linkPanelSession: (entryId, sessionId, link, filed) => {
      const data = fixture.panelData[entryId] ?? { sessions: {}, lastGroup: {} };
      if (Object.keys(data.sessions).some((id) => !fixture.sessions.some((s) => s.id === id))) return unmodelled('linkPanelSession')();
      return answer((fixture.panelData[entryId] = withLink(data, sessionId, link, filed, new Date().toISOString())));
    },
    onPanelDataChanged: on('onPanelDataChanged'),
    followCheckout: (id, root, question) => {
      following.get(id)?.();
      following.set(id, checkouts.follow(root, question, (read) => tellRead(id, structuredClone(read))));
    },
    unfollowCheckout: (id) => {
      following.get(id)?.();
      following.delete(id);
    },
    readCheckout: (dir, question) => checkouts.read(dir, question).then((read) => structuredClone(read)),
    onCheckoutRead: on('onCheckoutRead'),
    getFolders: () => answer(fixture.folders),
    openFolder: sent,
    log: sent,
  };

  /** The answers held back, by call, each waiting to be handed over. */
  const held = new Map<BridgeCall['name'], (() => void)[]>(fixture.heldFromStart.map((name) => [name, []]));

  /** `call` answered at once, or, while `name` is held, worked out now and handed over on release. */
  function throughHold(name: BridgeCall['name'], call: () => unknown): unknown {
    const waiting = held.get(name);
    if (!waiting) return call();
    const answered = Promise.resolve(call());
    // Handled here as well, so a held refusal is not reported as unhandled while it waits to be handed over.
    answered.catch(() => undefined);
    return new Promise((resolve, reject) => waiting.push(() => void answered.then(resolve, reject)));
  }

  // Every call is written down as it arrives, before it is answered.
  const recorded = Object.fromEntries(
    (Object.entries(api) as [keyof ClaudeUiApi, (...args: unknown[]) => unknown][]).map(([name, call]) => [
      name,
      (...args: unknown[]) => {
        calls.push({ name, args: args.map((arg) => (typeof arg === 'function' ? '<callback>' : structuredClone(arg))) });
        return throughHold(name, () => call(...args));
      },
    ]),
  ) as unknown as ClaudeUiApi;

  const control: BridgeControl = {
    calls,
    unmodelled: unmodelledCalls,
    readSettings,
    emit: (name, ...args) => {
      const found = listeners.get(name) ?? [];
      for (const callback of found) (callback as (...values: unknown[]) => void)(...args);
      return found.length;
    },
    hold: (name) => {
      if (!held.has(name)) held.set(name, []);
    },
    release: (name, order = 'called') => {
      const waiting = held.get(name) ?? [];
      held.delete(name);
      for (const handOver of order === 'called' ? waiting : [...waiting].reverse()) handOver();
    },
    fromMain: (plugin, port, message) => {
      const now = mainPorts.get(plugin);
      if (now?.number === port) now.port.postMessage(unpacked(message));
    },
    answerAsk: (plugin, ask) => answerAskBy(appAnswers, plugin, ask).then((value) => ({ value }), (error: unknown) => ({ refused: (error as Error).message })),
  };
  return { api: recorded, control };
}
