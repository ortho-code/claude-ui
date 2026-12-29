import { PROJECT, session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { group, row, titlesIn } from '../support/window';
import { onStandIns } from './stand-ins';

// The session list nests the sessions under the heads of the nesting the setting `nesting` names, one a plugin declares over its parts (docs/plugins.md § A nesting).

const head = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Thread head' });
// Worked on last, so without nesting it would come first.
const reply = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Thread reply', lastActivity: '2026-12-02T10:00:00.000Z' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'Loose work' });
const shelves = [
  { id: 'g-work', name: 'Work', project: PROJECT },
  { id: 'g-other', name: 'Other', project: PROJECT },
];
const thread = { heads: [head.id], under: { [reply.id]: head.id } };
const fixture = {
  sessions: [head, reply, loose],
  history: { [head.id]: [], [reply.id]: [], [loose.id]: [] },
  ...onStandIns({ shelves, on: { [head.id]: 'g-work', [reply.id]: 'g-work', [loose.id]: 'g-work' }, ...thread }),
};

test("the list nests each thread's sessions under its head, the hub naming the nesting's head, and a session in no thread has none", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(titlesIn(group(page, 'Work'))).toHaveText([head.title, reply.title, loose.title]);
  await expect(row(page, reply.title)).toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Thread of 1 session');
  await expect(row(page, loose.title).locator('.parent-mark')).toBeHidden();
});

test("a thread's session is drawn in its head's group, whatever its own group says", async ({ app, page }) => {
  await app.boot({ ...fixture, ...onStandIns({ shelves, on: { [head.id]: 'g-work', [reply.id]: 'g-other' }, ...thread }) });
  await expect(titlesIn(group(page, 'Work'))).toHaveText([head.title, reply.title]);
  await expect(titlesIn(group(page, 'Other'))).toHaveCount(0);
});

test("a head's hub folds its thread", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, head.title).locator('.parent-mark').click();
  await expect(row(page, reply.title)).toBeHidden();
  await expect.poll(async () => (await app.saved())?.collapsedParents).toEqual([head.id]);
});

test('a nesting no plugin in force declares nests nothing', async ({ app, page }) => {
  await app.boot({ ...fixture, nestings: [] });
  await expect(row(page, reply.title)).toBeVisible();
  await expect(row(page, reply.title)).not.toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toBeHidden();
});
