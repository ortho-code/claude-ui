import type { PanelEntry, PathBase, PathKind } from '../../shared/panels';
import { parseDuration } from '../../shared/helpers/durations';
import { isFixedPath } from '../../shared/helpers/path-check';
import { optionProblems, type OptionsDecl } from '../../shared/options';
import type { OptionDecl } from '../../shared/plugins/contract';

/**
 * A panel type's own settings, the entry's `options`: declared by the type, checked by the type, read by nobody else.
 *
 * THE LAYOUT READS THE LAYOUT.
 * It checks an entry's `id`, `type`, `title`, `hidden` and `icon` and hands `options` over whole; what is wrong inside them is the type's to say, through its host, when it is mounted and before it runs, by the one checker every declaration takes (`shared/options.ts`).
 */

/**
 * The folder a `command` or `terminal` panel runs in, when it is not the context directory itself.
 * ONE declaration, used by both types.
 * Absolute or under `~` is FIXED: there, whatever is selected.
 * Relative is under the context directory, so it follows the project into a subfolder.
 */
export const CWD_OPTION: OptionDecl = { name: 'cwd', kind: 'path', against: 'context', must: 'directory' };

/**
 * How often a panel runs again on its own, for a type that re-runs at all: ONE declaration, taken by the types that want it and by no other, since a shell has nothing to re-run.
 * Its bounds are those of every wait a panel's timer takes, a run's own `next` included (`readControl`).
 * Ten seconds at the least, so a typo cannot turn a panel into a script started every second.
 * A day at the most (the user's choice, 2026-10-08), which also keeps every wait well inside the 2^31 − 1 ms a timer holds: past that a browser's `setTimeout` wraps the delay to a signed 32-bit value, which up to about 49 days turns negative and fires at once, and beyond fires after some shorter, wrong delay.
 */
export const INTERVAL_OPTION: OptionDecl = { name: 'interval', kind: 'duration', atLeast: 10_000, atMost: 24 * 3_600_000 };

/**
 * What a panel watches: ONE declaration, for the types that re-run, as `interval` is.
 * `git`, the git working tree of the folder the panel runs in; a folder in none, or one git cannot answer for, is a problem, which `prepare` names.
 * Named for what is watched, so another value can join it.
 */
export const WATCH_OPTION: OptionDecl = { name: 'watch', kind: 'choice', values: ['git'] };

/** The list kind's `watch`, which also takes `sessions`, the sessions snapshot its runs are given (`snapshot.ts`): a `command` panel is given none, so it has nothing there to watch. */
export const LIST_WATCH_OPTION: OptionDecl = { ...WATCH_OPTION, values: [...(WATCH_OPTION.values ?? []), 'sessions'] };

/** Whether an entry's options watch its git working tree: the one reading of `watch: git`, for the check and for the poll. */
export function watchesGit(options: Record<string, unknown>): boolean {
  return options.watch === 'git';
}

/** Whether an entry's options watch the sessions snapshot: the one reading of `watch: sessions`. */
export function watchesSessions(options: Record<string, unknown>): boolean {
  return options.watch === 'sessions';
}

/** How often an entry's panel runs on its own, in ms: its own `interval`, else `fallback` (a type's default, as the file writes it); null for neither, or for one that is not a duration. */
export function intervalOf(options: Record<string, unknown>, fallback: string | null = null): number | null {
  const value = typeof options.interval === 'string' ? options.interval : fallback;
  return value === null ? null : parseDuration(value);
}


const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * An entry's options as written; `{}` when it has none.
 * The layout has already refused an `options` that is not an object.
 */
export function optionsOf(entry: PanelEntry | null): Record<string, unknown> {
  return isObject(entry?.options) ? entry.options : {};
}

/** One path option to ask main about. */
export interface PathAsk {
  name: string;
  value: string;
  base: PathBase;
  must: PathKind;
}

/**
 * The path options an entry gives, with what each resolves against and must be: what main is asked about.
 * Only for options whose shape passed.
 * `contextDir` is the panel's context directory, or null without one: a relative value against the context then has nothing to be checked against and is left out, since the panel says "Pick a project" for it instead.
 */
export function pathChecks(options: Record<string, unknown>, decl: OptionsDecl, contextDir: string | null): PathAsk[] {
  const asks: PathAsk[] = [];
  for (const option of decl.options) {
    const value = options[option.name];
    if (option.kind !== 'path' || typeof value !== 'string') continue;
    const must = option.must ?? 'executable';
    if (option.against !== 'context') asks.push({ name: option.name, value, base: 'config', must });
    // A fixed value ignores its base, so any will do; a relative one needs the context it is under.
    else if (isFixedPath(value)) asks.push({ name: option.name, value, base: { dir: '/' }, must });
    else if (contextDir !== null) asks.push({ name: option.name, value, base: { dir: contextDir }, must });
  }
  return asks;
}

/** What checking an entry's options found: every problem, and where each path option resolved to. */
export interface OptionsCheck {
  /** Empty means the panel can run. */
  problems: string[];
  /** The absolute path each checked path option resolved to, by option name: what the run uses, so it goes where the check looked. */
  paths: Record<string, string>;
}

/** Every problem with an entry's options: the shape, and when that is sound, each path as main finds it. */
export async function checkOptions(options: Record<string, unknown>, decl: OptionsDecl, contextDir: string | null): Promise<OptionsCheck> {
  const shape = optionProblems(options, decl);
  if (shape.length > 0) return { problems: shape, paths: {} };
  const asks = pathChecks(options, decl, contextDir);
  const checks = await Promise.all(asks.map(({ value, base, must }) => window.claudeUi.checkPath(value, base, must)));
  return {
    problems: checks.flatMap((check) => (check.problem ? [`${check.problem}.`] : [])),
    paths: Object.fromEntries(asks.map((ask, index) => [ask.name, checks[index]!.path])),
  };
}
