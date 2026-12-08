import type { DetailLine, FactValue, KnownLink } from '../../../../src/shared/plugins/contract';
import type { Pr } from './prs';
import type { OpenStatus, Role, Status } from './status';

/** How many approvals a repository's PRs need before they count as approved, by repository without regard to its capitals, as the `approvals` option gives them. */
export type Approvals = ReadonlyMap<string, number>;

/** `approvals`, the option as the script is handed it: a list of `{ repository, count }`, one with no repository or no whole count of at least one left out. */
export function approvalsOf(option: string | undefined): Approvals {
  const list: unknown = option === undefined ? [] : JSON.parse(option);
  const approvals = new Map<string, number>();
  if (!Array.isArray(list)) return approvals;
  for (const item of list as { repository?: unknown; count?: unknown }[]) {
    if (typeof item.repository === 'string' && typeof item.count === 'number' && Number.isInteger(item.count) && item.count >= 1) approvals.set(item.repository.toLowerCase(), item.count);
  }
  return approvals;
}

/**
 * Whether an open PR counts as approved: GitHub says so, and where its repository needs a number of approvals, it has that many.
 * The number only raises GitHub's bar, never lowers it: a PR GitHub does not call approved would not merge; a count not known falls short of any number.
 */
function isApproved(status: OpenStatus, required: number | null): boolean {
  return status.review === 'approved' && (required === null || (status.approvals ?? 0) >= required);
}

/** Every `state` value a PR holds by its status, a request for changes with the reviews asking for it as its tokens. */
function statesOf(status: Status, required: number | null): FactValue[] {
  if (status.state !== 'open') return [status.state];
  const approved = isApproved(status, required);
  const holds: [FactValue, boolean][] = [
    ['open', true],
    ['draft', status.draft],
    [{ value: 'changes-requested', tokens: status.changesRequested }, status.review === 'changes-requested'],
    ['approved', approved],
    ['review-required', status.review === 'review-required' || (status.review === 'approved' && !approved)],
    ['checks-failed', status.checks === 'failed'],
    ['checks-running', status.checks === 'running'],
    ['conflict', status.conflict === true],
    ['new-commits', status.newCommits === true],
    ['review-asked', status.reviewAsked === true],
  ];
  return holds.filter(([, held]) => held).map(([value]) => value);
}

/** The `state` values an open PR's status cannot tell: commits since your review or your review asked where GitHub left that out, and approved where its repository needs a number and the count was left out. */
function untoldOf(status: Status, required: number | null): string[] {
  if (status.state !== 'open') return [];
  return [...(status.newCommits === null ? ['new-commits'] : []), ...(status.reviewAsked === null ? ['review-asked'] : []), ...(status.approvals === null && required !== null ? ['approved'] : [])];
}

/** Who a PR is by and your role on it, as the line under its name says them: "by Jan Jansen · reviewing", or "by Jan Jansen" for someone else's; your own says nothing. */
function ownerLines(status: Status): string[] {
  const ROLE_WORDS: Record<Role, string | null> = { own: null, reviewing: 'reviewing', other: 'someone else’s' };
  if (status.role === null || status.role === 'own') return [];
  if (status.author === undefined) return [ROLE_WORDS[status.role]].filter((words): words is string => words !== null);
  return [`by ${status.author.name ?? status.author.login}`, ...(status.role === 'reviewing' ? ['reviewing'] : [])];
}

/** An open PR's approvals: `1 of 2 approvals` where its repository needs a number, `1 approval` or `2 approvals` where not, and nothing for none without a number, or a count not known. */
function approvalLine(status: OpenStatus, required: number | null): string | null {
  const count = status.approvals;
  if (count === null) return null;
  if (required !== null) return `${count} of ${required} approvals`;
  if (count === 0) return null;
  return count === 1 ? '1 approval' : `${count} approvals`;
}

/**
 * The lines under a PR's name, in order: its repository, who it is by and your role where it is not yours, what the standing says of it with when a merged or closed one settled, an open PR's approvals, and since when an open one is open.
 */
function detailsOf(pr: Pr, status: Status, required: number | null): DetailLine[] {
  const standing: DetailLine = status.state !== 'open' && status.settledAt !== undefined ? { standing: true, at: status.settledAt } : { standing: true };
  const approvals = status.state === 'open' ? approvalLine(status, required) : null;
  const since: DetailLine | null = status.state === 'open' && status.openedAt !== undefined ? { text: 'open since', at: status.openedAt } : null;
  return [pr.repository, ...ownerLines(status), standing, ...(approvals === null ? [] : [approvals]), ...(since === null ? [] : [since])];
}

/** The names a PR is found by, `pr:7` and `pr:acme/app#7`, which its page gives without asking GitHub. */
export const namesOf = (pr: Pr): string[] => [String(pr.number), `${pr.repository}#${pr.number}`];

/** What is known of a PR by its status: your role, whether it is done with, the names it is found by, its state and forge, what it cannot tell, and the lines under its name. */
export function knownOf(pr: Pr, status: Status, approvals: Approvals): KnownLink {
  const required = approvals.get(pr.repository.toLowerCase()) ?? null;
  return {
    role: status.role,
    settled: status.state !== 'open',
    names: namesOf(pr),
    facts: { state: statesOf(status, required), forge: ['github'] },
    untold: { state: untoldOf(status, required) },
    details: detailsOf(pr, status, required),
  };
}

const MINUTE = 60_000;

/** When to run again after `statuses` of the PRs asked: in a minute while any open PR's checks run, in five while any could still change, open, closed or with no status, or GitHub could not be asked, and never once every one is merged. */
export function nextRun(prs: readonly string[], statuses: ReadonlyMap<string, Status>, problem: string | null): number | 'off' {
  const each = prs.map((key) => statuses.get(key));
  if (each.some((status) => status?.state === 'open' && status.checks === 'running')) return MINUTE;
  if (problem !== null || each.some((status) => status?.state !== 'merged')) return 5 * MINUTE;
  return 'off';
}
