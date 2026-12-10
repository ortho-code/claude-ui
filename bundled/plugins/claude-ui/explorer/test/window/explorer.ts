import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { DEFAULT_DIFF_PICKS, defaultUi, type DiffPicks, type DiffQuestion, type DiffSummary, type EditorUi, type FileDiff, type FolderEntry, type FolderListing, type Openable, type SessionFileDiff, type TouchedFile } from '@claude-ui/plugin-kit/app';
import { readPlugin } from '@claude-ui/plugin-kit/testing';
import { file, fileDiff, here, PROJECT, sessionFile, summary, withLayout, type BridgeFixture, type Exchange, type PluginApp, type SessionSummary } from '@claude-ui/plugin-kit/window';

export { file, fileDiff, sessionFile, summary };

/** What the app keeps for a panel's entry, as the checks' stand-in for main holds it. */
export type PanelData = BridgeFixture['panelData'][string];
type HistoryUi = BridgeFixture['uiState']['history'];

/** The Editor, which the app ships as the opener of files, switched off in the Explorer's checks, which a stand-in opener takes the place of. */
const EDITOR = 'claude-ui/editor';

/** The stand-in opener of files, `acme/opener`: it writes down each file it is asked to open and says it shows that file, so the Explorer is checked with no Editor in the window. */
const opener = readPlugin(path.resolve(__dirname, '../fixtures/acme/opener'));

/** The layout: the sidebar, the terminal area, and an Explorer on the right with `explorerOptions`. */
const diffLayout = (explorerOptions: Record<string, string> | undefined): Partial<BridgeFixture> =>
  withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'changes', type: 'claude-ui/explorer/explorer', ...(explorerOptions ? { options: explorerOptions } : {}) }] },
      ],
    },
  });

/** What a panel's own file keeps when only its diff picks are set. */
export const picksData = ({ looks, ...entry }: Partial<DiffPicks>): PanelData => ({ sessions: {}, lastGroup: {}, entry: { ...DEFAULT_DIFF_PICKS, ...entry }, ...(looks ? { bySession: looks } : {}) });

/**
 * Boot with the project's session on show, the Explorer beside it and the stand-in opener of files in the Editor's place, and main answering each question from `diffs`.
 * `data` is what the Explorer's own file keeps and `editor` what the window keeps of the Editor (how it draws a diff), `tree` the project's working tree's fingerprint, `files` each file's diff by path, `also` a second session of the project open in a tab of its own, `history` the requests of the session on show, `historyUi` what the window keeps of the history (docked, its width), `as` what the session on show has otherwise than the fixture's, `checkouts` the other checkouts main answers for, each with its questions' answers, its files' diffs and its working tree's fingerprint, `nested` the repositories main finds inside a folder, by the folder, `explorerOptions` the Explorer entry's options, `bases` the branches main offers as a base, what each counts, which repository each checkout is in and what is kept, `sessionFiles` what main reads of a file's changes since the session on show first changed it, by absolute path, `opener` false for no opener of files at all, the stand-in's place left empty, `goneFolders` the folders the Explorer's main code finds gone, `touched` the files main reads the session on show's file tools read or changed, `alsoTouched` those of the second session, and `diskFiles` the files on disk a path a terminal prints resolves to.
 */
export async function bootDiff(
  app: PluginApp,
  diffs: Partial<Record<DiffQuestion, DiffSummary>>,
  options: { data?: PanelData; editor?: Partial<EditorUi>; tree?: string; files?: Record<string, FileDiff>; also?: SessionSummary; history?: Exchange[]; historyUi?: Partial<HistoryUi>; as?: Partial<SessionSummary>; checkouts?: Record<string, { diffs: Partial<Record<DiffQuestion, DiffSummary>>; files?: Record<string, FileDiff>; tree?: string }>; nested?: Record<string, string[]>; explorerOptions?: Record<string, string>; bases?: Partial<BridgeFixture['bases']>; sessionFiles?: Record<string, SessionFileDiff>; touched?: TouchedFile[]; alsoTouched?: TouchedFile[]; diskFiles?: string[]; wsl?: boolean; listings?: Record<string, FolderListing>; opener?: boolean; goneFolders?: string[] } = {},
): Promise<void> {
  const also = options.also ? [options.also] : [];
  const shown = { ...here, ...options.as };
  const checkouts = Object.entries(options.checkouts ?? {});
  const plugins = options.opener === false ? [] : [await opener];
  await app.boot({
    plugins,
    ...diffLayout(options.explorerOptions),
    sessions: [shown, ...also],
    openSessions: [shown.id, ...also.map((each) => each.id)],
    activeSession: shown.id,
    history: Object.fromEntries([shown, ...also].map((each) => [each.id, each === shown ? (options.history ?? []) : []])),
    diffs: { [PROJECT]: diffs, ...Object.fromEntries(checkouts.map(([root, checkout]) => [root, checkout.diffs])) },
    fileDiffs: { [PROJECT]: options.files ?? {}, ...Object.fromEntries(checkouts.map(([root, checkout]) => [root, checkout.files ?? {}])) },
    panelData: options.data ? { changes: options.data } : {},
    nested: options.nested ?? {},
    sessionFiles: { [shown.id]: options.sessionFiles ?? {} },
    touched: { [shown.id]: options.touched ?? [], ...Object.fromEntries(also.map((each) => [each.id, options.alsoTouched ?? []])) },
    diskFiles: options.diskFiles ?? [],
    listings: options.listings ?? {},
    bases: { candidates: {}, counts: {}, repoOf: {}, kept: {}, gone: [], ...options.bases },
    uiState: { ...defaultUi(), editor: { ...defaultUi().editor, ...options.editor }, history: { ...defaultUi().history, ...options.historyUi } },
    trees: { ...(options.tree ? { [PROJECT]: options.tree } : {}), ...Object.fromEntries(checkouts.flatMap(([root, checkout]) => (checkout.tree ? [[root, checkout.tree]] : []))) },
    wsl: options.wsl === true,
    pluginsOff: [EDITOR],
    goneFolders: options.goneFolders ?? [],
  });
}


export const panel = (page: Page): Locator => page.locator('.explorer-panel');
/** The list of the scope on show; the other scopes' wait hidden. */
export const shownList = (page: Page): Locator => panel(page).locator('.explorer-files:not([hidden])');
/** The rows under the roots: the folders and the files, each root's row left out. */
export const rows = (page: Page): Locator => shownList(page).locator('.list-row:not(.explorer-root)');
/** Each root's row, heading its section. */
export const rootRows = (page: Page): Locator => shownList(page).locator('.list-row.explorer-root');
export const note = (page: Page): Locator => panel(page).locator('.explorer-note');
export const questionButton = (page: Page): Locator => panel(page).locator('.diff-question');
export const menuRows = (page: Page): Locator => page.locator('.kebab-menu button.menu-row');
/** The button over the list naming what it lists, which opens the scope's menu. */
export const scopeButton = (page: Page): Locator => panel(page).locator('.explorer-scope');
/** Pick `label` from the scope's menu: a scope, or Files only read, which shows or leaves out the files This session only read. */
export async function pickFromScope(page: Page, label: 'Changed' | 'This session' | 'All files' | 'Files only read'): Promise<void> {
  await scopeButton(page).click();
  await menuRows(page).filter({ hasText: label }).click();
}
/** A folder's listing as main reads one: `entries` in the order given, each a file named as given or a folder named with a trailing `/`, `over` setting what a named entry has otherwise; `more` past those listed. */
export function listing(names: string[], over: Record<string, Partial<FolderEntry>> = {}, more = 0): FolderListing {
  const entries = names.map((name): FolderEntry => {
    const own = name.replace(/\/$/, '');
    return { name: own, folder: name.endsWith('/'), ignored: false, link: null, ...over[own] };
  });
  return { kind: 'listed', entries, more };
}

/** A file the session on show touched, changed in place and on disk unless a check says otherwise. */
export const touched = (path: string, over: Partial<TouchedFile> = {}): TouchedFile => ({ path, wrote: 'edited', read: false, gone: false, ...over });

/** What the stand-in opener was asked to open, in order. */
export const opened = (page: Page): Promise<Extract<Openable, { kind: 'file' }>[]> => page.evaluate(() => (window as unknown as { __opened: Extract<Openable, { kind: 'file' }>[] }).__opened);

/** The stand-in opener shows the file at `file` within the checkout at `root`, as an opener stepping to another file says it. */
export const showing = (page: Page, file: string, root: string | null = PROJECT): Promise<void> =>
  page.evaluate(([shown, within]) => (window as unknown as { __showing(path: string, root: string | null): void }).__showing(shown, within), [`${root ?? ''}${root ? '/' : ''}${file}`, root] as const);
