import { matches } from '../../src/shared/query/evaluate';
import { coreFields } from '../../src/shared/query/fields';
import { parseQuery } from '../../src/shared/query/parse';
import { registerSessionFields, sessionFieldOf } from '../../src/shared/plugins/session-fields';
import type { SessionSummary } from '../../src/shared/types';
import { session } from '../unit/renderer/fixtures';
import { facts, only } from '../unit/shared/query/facts';
import { registerMainKinds, TICKET, ticketsNeedsYou, ticketsReport } from '../tickets';
import { expect, test } from './support/fixture';
import { loadNote, quantile, report } from './support/measure';

/** Budget 192: a view's whole query at most 5 ms over 1,000 sessions, as a pure function (the design's decision 192). */
const BUDGET = 5;
const RUNS = 50;
/** Runs before the measured ones, so the JIT has compiled the evaluator, as it has in a window that has drawn its list. */
const WARM_UP = 10;
const DAY = 86_400_000;

/** Every field, each OR part a different mix, and free words: the most a query asks per session. */
const QUERY = [
  `-is:worktree -is:finished -is:running has:${TICKET} status:busy`,
  'needs:any project:app group:shelf title:fix',
  'active:<today-30d acme/later/due:tomorrow',
  `${TICKET}:owner ${TICKET}.state:done,dropped is:worktree -is:gone`,
  'fix login',
].join(' OR ');

const sessions: SessionSummary[] = Array.from({ length: 1000 }, (_, i) =>
  session({
    id: `s${i}`,
    title: `Session ${i} about thing ${i % 37}`,
    firstMessage: `Work on part ${i % 11} of the thing`,
    repoRoot: `/work/project-${i % 9}`,
    cwd: `/work/project-${i % 9}`,
    lastActivity: new Date(Date.now() - (i % 90) * DAY).toISOString(),
  }),
);

test('a query with every field over 1,000 sessions evaluates within its budget', ({ throttle }) => {
  // A pure function in the test's own Node process, which the browser's CPU throttle does not reach.
  test.skip(throttle > 1, 'measured at the machine speed only');
  registerMainKinds();
  registerSessionFields([sessionFieldOf('acme/later', { id: 'due', kind: 'moment', words: 'when it comes back', from: '/due', search: false, icon: 'list', pill: null })]);
  const fields = coreFields(ticketsNeedsYou());
  const known = facts({ now: Date.now(), running: only('s3', 's30'), sessionData: (plugin, s) => (plugin === 'acme/later' && Number(s.id.slice(1)) % 3 === 0 ? { due: Date.now() + DAY } : undefined), groupName: (s) => (Number(s.id.slice(1)) % 5 === 0 ? 'Shelf' : undefined), plugins: [ticketsReport(Object.fromEntries(sessions.flatMap((s, i) => (i % 4 === 0 ? [[s.id, [{ n: i, role: 'owner' as const, state: ['done'], settled: true }]]] : []))))] });
  const times: number[] = [];
  for (let run = 0; run < WARM_UP + RUNS; run++) {
    const start = performance.now();
    const query = parseQuery(QUERY, fields.fields);
    sessions.filter((each) => matches(each, query, fields, known));
    if (run >= WARM_UP) times.push(performance.now() - start);
  }
  report('192, evaluating a query, 1,000 sessions', [{ event: 'a query with every field', values: times, budget: BUDGET }]);
  const load = loadNote();
  expect.soft(quantile(times, 0.95), `95th percentile of a query's evaluation${load ? ` (${load})` : ''}`).toBeLessThanOrEqual(BUDGET);
});
