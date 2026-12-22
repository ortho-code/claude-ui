import { describe, expect, it } from 'vitest';
import { store, type TabState } from '../../../../src/renderer/state/app';
import { queryFacts, queryFields, type QueryView } from '../../../../src/renderer/state/query-facts';
import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import { PAGE, TICKET, ticketsNeedsYou, ticketsReport } from '../../../tickets';
import { session, wasRunning } from '../fixtures';

const a = session({ id: 'a', repoRoot: '/work/claude-ui' });
const b = session({ id: 'b', repoRoot: '/work/other' });
const tab = (s: typeof a, terminalId: string | null): TabState => ({ token: `t-${s.id}`, session: s, terminalId }) as TabState;
const view = (over: Partial<QueryView>): QueryView => ({ ...store.get(), ...over });

describe('queryFacts', () => {
  it('tells a session with a tab from one whose tab runs claude', () => {
    const facts = queryFacts(view({ tabs: [tab(a, 'term-1'), tab(b, null)] }));
    expect([facts.tabbed(a), facts.tabbed(b)]).toEqual([true, true]);
    expect([facts.running(a), facts.running(b)]).toEqual([true, false]);
  });

  it("names claude's ask by its type until the session is marked read", () => {
    const statuses = new Map([['a', 'waiting'], ['b', 'ready']]);
    expect([queryFacts(view({ statuses })).claudeAsks(a), queryFacts(view({ statuses })).claudeAsks(b)]).toEqual(['claude.asks', 'claude.ready']);
    expect(queryFacts(view({ statuses, acked: new Set(['a']) })).claudeAsks(a)).toBeNull();
    expect(queryFacts(view({ statuses: new Map([['a', 'busy']]) })).claudeAsks(a)).toBeNull();
  });

  it("names a session's group by a grouping and its project as the list does, a child's by its parent's group", () => {
    const shelves = { name: 'acme/shelves/shelf', plugin: 'acme/shelves', words: 'a shelf', of: '/shelf', groups: '/shelves' };
    const c = session({ id: 'c', repoRoot: '/work/claude-ui' });
    const facts = queryFacts(
      view({
        groupState: { parents: ['a'], parentOf: { c: 'a' }, groups: [], groupOf: {} },
        pluginGroupings: [shelves],
        pluginData: new Map([['acme/shelves', { shelves: [{ id: 'g', name: 'Shelf', project: '/work/claude-ui' }] }]]),
        pluginSessionData: new Map([['acme/shelves', new Map([['a', { shelf: 'g' }]])]]),
        projectNames: new Map([['/work/claude-ui', 'The app']]),
      }),
    );
    expect([facts.groupName(a, shelves.name), facts.groupName(b, shelves.name), facts.groupName(c, shelves.name)]).toEqual(['Shelf', undefined, 'Shelf']);
    expect(facts.groupName(a, 'acme/other/grouping')).toBeUndefined();
    expect([facts.projectName(a), facts.projectName(b)]).toEqual(['The app', 'other']);
  });

  it('tells a parent and its child from the group state', () => {
    const facts = queryFacts(view({ groupState: { groups: [], groupOf: {}, parents: ['a'], parentOf: { b: 'a' } } }));
    expect([facts.parent(a), facts.parent(b), facts.child(a), facts.child(b)]).toEqual([true, false, false, true]);
  });

  it('reads the worktree mark as the row shows it: a worktree it runs in, one it left, or a checkout it worked in', () => {
    const facts = queryFacts(view({}));
    expect(facts.worktree(session({ id: 'w' }))).toBe(false);
    expect(facts.worktree(session({ id: 'w', worktree: 'wt' }))).toBe(true);
    expect(facts.worktree(session({ id: 'w', leftWorktree: 'wt' }))).toBe(true);
    expect(facts.worktree(session({ id: 'w', checkouts: [{ root: '/repo/.claude/worktrees/wt', at: '2026-10-26T10:00:00.000Z', gone: false, own: false }] }))).toBe(true);
  });

  it('reads a session as gone when its folder is, as its dimmed row does', () => {
    const facts = queryFacts(view({}));
    expect(facts.gone(session({ id: 'g', cwd: '/gone', cwdExists: false }))).toBe(true);
    expect(facts.gone(session({ id: 'g' }))).toBe(false);
  });

  it("says a session asks for you as its dot counts it: waiting and not read, or a reason no plugin's hold holds back", () => {
    const c = session({ id: 'c' });
    const statuses = new Map([['a', 'waiting']]);
    const needsYou = new Map([['b', [wasRunning]], ['c', [wasRunning]]]);
    const pluginSessionData = new Map([['acme/later', new Map([['c', { holds: true }]])]]);
    const facts = queryFacts(view({ statuses, needsYou, pluginSessionData, pluginHolds: [{ plugin: 'acme/later', from: '/holds' }] }));
    expect([facts.asking(a), facts.asking(b), facts.asking(c)]).toEqual([true, true, false]);
    expect(queryFacts(view({ statuses, acked: new Set(['a']) })).asking(a)).toBe(false);
  });

  it('ranks a session by where what its dot shows stands in the strength order, the same as the sessions file', () => {
    const statuses = new Map([['a', 'waiting'], ['b', 'busy']]);
    const facts = queryFacts(view({ statuses }));
    expect(facts.rank(a)).toBeLessThan(facts.rank(b)!);
    expect(queryFacts(view({ statuses: new Map([['a', 'no-such-status']]) })).rank(a)).toBeNull();
  });

  it('names the project on show as current, or the one the asker shows', () => {
    expect(queryFacts(view({ activeProject: '/work/claude-ui' })).current).toBe('/work/claude-ui');
    expect(queryFacts(view({ activeProject: '/work/claude-ui' }), Date.now(), null).current).toBeNull();
  });

  it("reads a session's links of every plugin, kind by kind, each with its label, role and settling as its plugin last told them", () => {
    const linked = session({ id: 'linked' });
    const index = indexPluginLinks([ticketsReport({ linked: [{ n: 1, title: 'Tick per host', role: 'watcher', settled: true, state: ['done'] }] }, null, { linked: ['X'] })]);
    const facts = queryFacts(view({ pluginLinks: index }));
    expect(facts.links(linked).map(({ kind, key, label, role, state }) => ({ kind, key, label, role, state }))).toEqual([
      { kind: TICKET, key: 'T-1', label: 'T-1 · Tick per host', role: 'watcher', state: { settled: true } },
      { kind: PAGE, key: 'page:X', label: 'X', role: null, state: null },
    ]);
  });
});

describe('queryFields', () => {
  it('makes the fields again only when the needs-you categories and types change', () => {
    const registry = ticketsNeedsYou();
    const first = queryFields({ needsYouTypes: registry, settings: null });
    expect(queryFields({ needsYouTypes: registry, settings: null })).toBe(first);
    expect(queryFields({ needsYouTypes: { ...registry }, settings: null })).not.toBe(first);
    expect(first.fields.get('needs')?.values?.some((value) => value.value === 'finish-up')).toBe(true);
  });
});
