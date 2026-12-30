import { resolveContext } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';
import { placement, type Placement } from '@ortho-code/claude-ui-plugin-kit/internal/shared';
import type { PanelFolder, PreparedPanel, Where } from '@ortho-code/claude-ui-plugin-kit/app';
import type { PanelRunEvent } from '../../shared/panels';
import { PANEL_TIMEOUT_MS } from '../../shared/panels';
import type { NextBounds } from '../../shared/helpers/control-file';
import { folderName, worktreeAt } from '../rules/sessions';
import type { View } from '../state/app';
import { pickedFor, tabOnShow } from '../state/on-show';
import { INTERVAL_OPTION, checkOptions, watchesGit } from './options';
import type { OptionsDecl, PanelContext } from '@ortho-code/claude-ui-plugin-kit';
import type { Watched } from '../../shared/checkouts/tree-watch';

/**
 * What the types that run something share — `command`, `terminal`, and the `list` kind behind the config folder's types: where a panel runs, the check before it does, and how a run's end is worded.
 */

/** The slices the panels' context is read from, named once: `whereOf` can read only these, and the tree is told of a change to any of them. */
export const WHERE_SLICES = ['activeProject', 'onShow', 'sessionRuns', 'picks'] as const;

/**
 * Where the panels are: the tab on show's session, or without one the project chosen.
 * The session is read from the tab itself, since a `/clear` or a move into another folder changes it under the same tab, which is why the tabs are among the slices.
 * Its folder is where it works, the checkout it last changed a file in (`workCwd`), which is its own folder unless that is another; only the panels follow it there, and a resume still runs where the session does.
 * A checkout picked for the session from its worktree list wins over that, while its list holds it and it is not gone (`pickedFor`).
 * That checkout is the main one or a worktree, named as main names a worktree, by its folder.
 */
export function whereOf(view: View<(typeof WHERE_SLICES)[number]>): Where {
  const tab = tabOnShow(view);
  if (!tab) return { tab: null, project: view.activeProject };
  const { workCwd, cwd, repoRoot, id, worktree } = tab.session;
  const picked = pickedFor(tab.session, view);
  const looks = picked || workCwd;
  return { tab: { cwd: looks || cwd, repoRoot, id, worktree: looks ? worktreeAt(looks, repoRoot) : worktree, picked: picked !== '' }, project: view.activeProject };
}

/**
 * The context a run or a shell is handed: the selection as it is at that moment, with `cwd` the folder it actually runs in, so `CLAUDE_UI_CWD` tells the truth.
 * A fixed panel with nothing selected gets empty project and session variables rather than none.
 * What belongs to a `project` of its own, such as a terminal panel's shell, is handed that project, and the selection's session only where the session is in it: a shell of one project started while another project's tab is on show is not that tab's.
 */
export function runContext(context: PanelContext | null, dir: string, project: string | null = null): PanelContext {
  if (project !== null && context?.projectRoot !== project) return { projectRoot: project, cwd: dir, sessionId: '' };
  return { projectRoot: context?.projectRoot ?? '', cwd: dir, sessionId: context?.sessionId ?? '' };
}

/** A panel about to run: what is wrong with its options, or, when nothing is, the context it runs with — null for one with nowhere to run. */
export interface Prepared {
  problems: string[];
  run: PanelContext | null;
  /** The problem is git not answering, which it may when asked again (`PanelRuns` does, a few times). */
  retry?: boolean;
  /** For a panel that watches git whose options and folder pass: the folder it runs in, and its working tree's fingerprint as the check found it. */
  watched?: Watched;
  /** For a panel that can run where the selection places it: the folder its header names (`folderOf`); absent otherwise. */
  folder?: PanelFolder | null;
}

/**
 * The folder a panel looks in, as its header names it: the checkout the selection puts it in, by the worktree's name or else the project's folder, and the whole path its run goes to, a relative `cwd`'s subfolder included.
 * Null for a panel with a folder of its own, which no selection moves.
 */
export function folderOf(place: Placement, where: Where, context: PanelContext, dir: string): PanelFolder | null {
  if (place.kind === 'fixed') return null;
  const worktree = where.tab?.worktree ?? '';
  return { name: worktree || folderName(context.projectRoot), worktree: worktree !== '', path: dir, picked: where.tab?.picked ?? false, session: where.tab?.id ?? null };
}

/**
 * Check a panel's options against the current selection, then place the panel.
 * The folder comes from the check, so the run goes exactly where main looked.
 */
async function placed(options: Record<string, unknown>, decl: OptionsDecl, where: Where): Promise<Prepared> {
  const context = resolveContext(where);
  const { problems, paths } = await checkOptions(options, decl, context?.cwd ?? null);
  if (problems.length > 0) return { problems, run: null };
  const place = placement(options.cwd, context);
  if (!place) return { problems: [], run: null };
  const run = runContext(context, place.kind === 'context' ? context!.cwd : paths.cwd!);
  // A placement that is not fixed has a context: `placement` answers null without one.
  return { problems: [], run, folder: context ? folderOf(place, where, context, run.cwd) : null };
}

/** What a plugin's panel is told of its options and its place (`PanelHost.prepare`), by the check and the placing the app's own panels go through. */
export async function preparedPanel(options: Record<string, unknown>, decl: OptionsDecl, where: Where): Promise<PreparedPanel> {
  const { problems, run, folder } = await placed(options, decl, where);
  return { problems, dir: run?.cwd ?? null, folder: folder ?? null };
}

/**
 * The one path both types take before a run or a shell start, and when they check themselves: its options checked and the panel placed (`placed`), then what it watches.
 * A panel that watches git asks main, once it has a folder, whether that folder is in a git working tree, and cannot run when it is not, or when git cannot say: the option is about that tree, and without one it has nothing to watch.
 */
export async function prepare(options: Record<string, unknown>, decl: OptionsDecl, where: Where): Promise<Prepared> {
  const prepared = await placed(options, decl, where);
  const { run, folder } = prepared;
  if (run && watchesGit(options)) {
    const tree = await window.claudeUi.panelTree(run.cwd);
    // No working tree is git's definite answer, and stands until the panel is looked at again: a Refresh, a reveal, a change in the config folder, or a switch that runs it.
    if (tree.kind === 'none') return { problems: [`watch: git, but ${run.cwd} is not in a git working tree; press Refresh once it is.`], run: null };
    // Git not answering is as much a refusal, since there is no tree to watch, but it may answer when asked again.
    if (tree.kind === 'failed') return { problems: [`watch: git, but git could not look at ${run.cwd}: ${tree.error.replace(/\.$/, '')}.`], run: null, retry: true };
    return { problems: [], run, watched: { dir: run.cwd, fingerprint: tree.fingerprint }, folder };
  }
  return prepared;
}

/**
 * The header's word on a run that has ended, or '' for one that ended well.
 * One place for the wording, so the panel's header and anything that later quotes it (a tooltip) agree.
 */
export function endLabel(event: PanelRunEvent): string {
  switch (event.kind) {
    case 'exit':
      if (event.error) return event.error;
      if (event.code === 0) return '';
      return event.code === null ? `killed by ${event.signal ?? 'a signal'}` : `exit ${event.code}`;
    case 'truncated':
      return 'output cut at 1 MB';
    case 'stopped':
      switch (event.reason) {
        case 'timeout':
          return `stopped after ${PANEL_TIMEOUT_MS / 1000} s`;
        case 'truncated':
          return 'output cut at 1 MB';
        default:
          // A stop the app asked for itself — a re-run, a removal, the quit — is not the command's doing.
          return '';
      }
    default:
      return '';
  }
}

/**
 * Whether a run's end is a failure worth a dot on the rail: a non-zero exit, a signal, a failure to start, the timeout, or the output cap.
 * A stop the app asked for itself — a re-run, a removal, the quit — is not the command failing, so it says nothing.
 */
export function runFailed(event: PanelRunEvent): boolean {
  switch (event.kind) {
    case 'exit':
      return event.error !== undefined || event.code !== 0;
    case 'truncated':
      return true;
    case 'stopped':
      return event.reason === 'timeout' || event.reason === 'truncated';
    default:
      return false;
  }
}

/** A panel's `next` is held to its interval's bounds (`INTERVAL_OPTION`). */
export const PANEL_NEXT: NextBounds = { atLeast: INTERVAL_OPTION.atLeast!, atMost: INTERVAL_OPTION.atMost! };
