import type { Locator, Page } from '@playwright/test';
import { defaultUi, here, opened, PROJECT, withLayout, type BridgeFixture, type PluginApp } from '@claude-ui/plugin-kit/window';
import type { DiffQuestion, DiffSummary, FileDiff, SessionFileDiff, StepFile } from '@claude-ui/plugin-kit/app';
import { DEFAULT_PICKS, type EditorUi } from '../../picks';
import type { Exchange, SessionSummary } from '@claude-ui/plugin-kit/window';

/** What a check boots beside the checkout's changed files: `editor` what the window keeps of the Editor (how it draws a diff), `tree` the project's working tree's fingerprint, `files` each file's diff by path, `also` a second session of the project open in a tab of its own, `history` the requests of the session on show, `historyUi` what the window keeps of the history (docked, its width), `sessionFiles` what main reads of a file's changes since the session on show first changed it, by absolute path, `diskFiles` the files on disk a path a terminal prints resolves to. */
export interface EditorBoot {
  editor?: Partial<EditorUi>;
  tree?: string;
  files?: Record<string, FileDiff>;
  also?: SessionSummary;
  history?: Exchange[];
  historyUi?: Partial<BridgeFixture['uiState']['history']>;
  sessionFiles?: Record<string, SessionFileDiff>;
  diskFiles?: string[];
  wsl?: boolean;
}

/** The files a list of the project's changed files gives, in its order, as a list hands each to the opener of files. */
let list: StepFile[] = [];

/** Boot with the project's session on show, its Editor in the drawer, and main answering each question of the project from `diffs`; the list a check opens files from is `since`'s. */
export async function bootEditor(app: PluginApp, diffs: Partial<Record<DiffQuestion, DiffSummary>>, options: EditorBoot = {}): Promise<void> {
  const since = diffs.since;
  const against = since?.against;
  list = since && against ? since.files.map((file) => ({ root: PROJECT, question: "since" as const, against, file })) : [];
  const also = options.also ? [options.also] : [];
  await app.boot({
    plugins: [],
    // The sidebar as wide as the app's own checks' sidebar, Explorer and the divider between them together, so the Editor has the width those checks give it.
    ...withLayout({ version: 2, root: { id: 'window', columns: [{ id: 'sidebar', size: '685px', panels: [{ id: 'sessions', type: 'sessions' }] }, { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] }] } }),
    sessions: [here, ...also],
    openSessions: [here.id, ...also.map((each) => each.id)],
    activeSession: here.id,
    history: Object.fromEntries([here, ...also].map((each) => [each.id, each === here ? (options.history ?? []) : []])),
    diffs: { [PROJECT]: diffs },
    fileDiffs: { [PROJECT]: options.files ?? {} },
    sessionFiles: { [here.id]: options.sessionFiles ?? {} },
    diskFiles: options.diskFiles ?? [],
    uiState: { ...defaultUi(), editor: { ...DEFAULT_PICKS, ...options.editor }, history: { ...defaultUi().history, ...options.historyUi } },
    trees: options.tree ? { [PROJECT]: options.tree } : {},
    wsl: options.wsl === true,
  });
}

/** The `n`th file of the list, opened as a press on it opens it: as a preview, or kept as a double click keeps it. */
export const fromList = (app: PluginApp, n: number): { press(): Promise<void>; keep(): Promise<void> } => {
  const open = async (keep: boolean): Promise<void> => {
    const step = list[n];
    if (n >= list.length) throw new Error(`the list has no file ${n}`);
    await opened(app, { kind: 'file', path: `${step.root}/${step.file.path}`, keep, spot: null, session: null, diff: { root: step.root, question: step.question, against: step.against, files: list } });
  };
  // A double click presses first, opening a preview in place of the one before, and then keeps it.
  return { press: () => open(false), keep: async () => { await open(false); await open(true); } };
};

/** The Editor's view, in the drawer. */
export const editor = (page: Page): Locator => page.locator('.editor-view');
export const diffLines = (page: Page): Locator => editor(page).locator('.diff-hunks .diff-line');
export const fileNote = (page: Page): Locator => editor(page).locator('.diff-file-note');
/** The sentence in a file's place when it offers a button under it. */
export const fileSentence = (page: Page): Locator => fileNote(page).locator(':scope > div:first-child');
/** The button under that sentence. */
export const fileLift = (page: Page): Locator => fileNote(page).locator('.pane-actions button');
/** Where the stepper is, in words; a narrow header shows it as numbers instead. */
export const position = (page: Page): Locator => editor(page).locator('.diff-position-long');
/** A switch in the diff header's controls, Hide whitespace or Changes only. */
export const diffToggle = (page: Page, label: 'Hide whitespace' | 'Changes only'): Locator => editor(page).locator('.diff-file-controls .pill', { hasText: label });
/** The Editor's tabs, in its header. */
export const editorTabs = (page: Page): Locator => page.locator('.editor-view .panel-tabs .tab');
/** The path of the file the Editor's tab on show shows, in its header. */
export const filePath = (page: Page): Locator => editor(page).locator('.diff-file-path');
export const menuRows = (page: Page): Locator => page.locator('.kebab-menu button.menu-row');
