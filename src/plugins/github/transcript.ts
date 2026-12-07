import type { HandedRecord } from '../../shared/plugins/contract';
import { postedPrs } from './posted';
import { keyOf, type Pr } from './prs';

/** The tools whose calls run a shell command. */
const SHELL_TOOLS = ['Bash', 'PowerShell'];

/**
 * The PRs a session's records link, read record by record, by `keyOf`: those a `pr-link` record names, and those a review or comment claude posted names, since Claude Code links none for a review, nor for a comment posted through `gh api`.
 * Claude Code writes the same record again through a session, so each PR is kept once, where it first appears, as spelt there.
 */
export class SessionPrs {
  private readonly byKey = new Map<string, Pr>();

  constructor(records: readonly HandedRecord[]) {
    for (const record of records) {
      if (record.kind === 'record') this.linked(record.record);
      else if (SHELL_TOOLS.includes(record.tool)) this.posted(record.input);
    }
  }

  /** The PRs, in the order first linked. */
  get all(): Pr[] {
    return [...this.byKey.values()];
  }

  /** A `pr-link` record, as Claude Code writes one when a session opens or links a PR. */
  private linked(record: Record<string, unknown>): void {
    const pr = linkedPr(record);
    if (pr) this.keep(pr);
  }

  /** A shell call claude made, read for the PRs it posted a review or comment on. */
  private posted(input: unknown): void {
    const command = (input as { command?: unknown } | null)?.command;
    if (typeof command !== 'string') return;
    for (const pr of postedPrs(command)) this.keep(pr);
  }

  private keep(pr: Pr): void {
    const key = keyOf(pr);
    if (!this.byKey.has(key)) this.byKey.set(key, pr);
  }
}

/** The PR a `pr-link` record names, or null for a record this cannot use: its number a positive whole number, its repository a name, its page an https address. */
function linkedPr(record: Record<string, unknown>): Pr | null {
  const { prNumber, prRepository, prUrl } = record;
  if (typeof prNumber !== 'number' || !Number.isInteger(prNumber) || prNumber <= 0) return null;
  if (typeof prRepository !== 'string' || !prRepository) return null;
  if (typeof prUrl !== 'string' || !prUrl.startsWith('https://')) return null;
  return { repository: prRepository, number: prNumber, url: prUrl };
}
