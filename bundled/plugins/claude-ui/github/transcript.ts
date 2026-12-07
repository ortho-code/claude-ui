import type { HandedRecord } from '../../../../src/shared/plugins/contract';
import { postedNodes, postedNumbers, postedPrs, prCreates } from './posted';
import { keyOf, type Pr } from './prs';

/**
 * A PR a session may have made or posted on that only GitHub can name, and when the command ran: one created, by its repository and branch, since the command's output cannot be relied on to name it; an id a review or comment posted through GraphQL names; or an issue or PR a comment was posted on by number, which GitHub numbers from one count.
 */
export type ToFind = { repository: string; head: string; at: string } | { node: string; at: string } | { repository: string; number: number; at: string };

/** The tools whose calls run a shell command. */
const SHELL_TOOLS = ['Bash', 'PowerShell'];

/**
 * The PRs a session's records link, read record by record, by `keyOf`: those a `pr-link` record names, and those a review or comment claude posted names, since Claude Code links none for a review, nor for a comment posted through `gh api`.
 * Claude Code writes the same record again through a session, so each PR is kept once, where it first appears, as spelt there.
 * What only GitHub can name is kept apart (`toFind`), each once with the time of its latest command.
 */
export class SessionPrs {
  private readonly byKey = new Map<string, Pr>();
  private readonly finds = new Map<string, ToFind>();

  constructor(records: readonly HandedRecord[]) {
    for (const record of records) {
      if (record.kind === 'record') this.linked(record.record);
      else if (SHELL_TOOLS.includes(record.tool)) this.posted(record.input, record.at);
    }
  }

  /** The PRs, in the order first linked. */
  get all(): Pr[] {
    return [...this.byKey.values()];
  }

  /** What only GitHub can name, oldest command first. */
  get toFind(): ToFind[] {
    return [...this.finds.values()];
  }

  /** A `pr-link` record, as Claude Code writes one when a session opens or links a PR. */
  private linked(record: Record<string, unknown>): void {
    const pr = linkedPr(record);
    if (pr) this.keep(pr);
  }

  /** A shell call claude made at `at`, read for the PRs it posted a review or comment on, and for what only GitHub can name, which a call without its time cannot be looked for by. */
  private posted(input: unknown, at: string): void {
    const command = (input as { command?: unknown } | null)?.command;
    if (typeof command !== 'string') return;
    for (const pr of postedPrs(command)) this.keep(pr);
    if (at === '') return;
    // Each moved to the end with its newer time: a second try is the one to follow.
    const find = (key: string, each: ToFind): void => {
      this.finds.delete(key);
      this.finds.set(key, each);
    };
    for (const create of prCreates(command)) find(`branch\n${create.repository.toLowerCase()}\n${create.head}`, { ...create, at });
    for (const node of postedNodes(command)) find(`node\n${node}`, { node, at });
    for (const posted of postedNumbers(command)) find(`number\n${keyOf(posted)}`, { repository: posted.repository, number: posted.number, at });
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
