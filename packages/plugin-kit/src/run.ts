// Where a panel's run goes and when the next one is: the shapes, and the one rule for the folder.

/**
 * Where a run happens, and the flat fields the command gets in its environment as `CLAUDE_UI_*`.
 * Environment only for now; the JSON on stdin joins when a second type wants it.
 */
export interface PanelContext {
  /** The selected project's repo root. */
  projectRoot: string;
  /** The directory the command runs in: the active tab's cwd, else the project root, so a worktree session's panel reports the worktree. */
  cwd: string;
  /** The active tab's session, or '' without one. */
  sessionId: string;
}

/** When a run said its next run is: in ms, `off` for none, or null for nothing said, which leaves it to the interval. */
export type NextRun = number | 'off' | null;

/** Whether a path value names one place whatever is selected: absolute, or under the home directory. */
export function isFixedPath(value: string): boolean {
  return value.startsWith('/') || value === '~' || value.startsWith('~/');
}

/**
 * WHERE A PANEL RUNS, from its `cwd` option — one rule, pure and tested: without a `cwd`, the context directory itself; with an absolute or `~` one, that folder whatever is selected (FIXED, needing no context); with a relative one, under the context directory, so it follows the project into a subfolder.
 * Null when the panel needs a context and there is none: it says "Pick a project" rather than running somewhere nobody chose.
 */
export type Placement = { kind: 'context' } | { kind: 'fixed'; value: string } | { kind: 'under'; value: string };

export function placement(cwd: unknown, context: PanelContext | null): Placement | null {
  if (typeof cwd !== 'string') return context ? { kind: 'context' } : null;
  if (isFixedPath(cwd)) return { kind: 'fixed', value: cwd };
  return context ? { kind: 'under', value: cwd } : null;
}
