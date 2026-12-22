import { PROJECT, session, settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { group, menuItem, row, titlesIn } from '../support/window';
import { THREAD_NESTING, THREADS } from './threads';

// The session list nests the sessions under the heads of the nesting the setting `nesting` names, one a plugin declares over its parts: your pieces of work, the parents plugin's, unless it names another (docs/plugins.md § A nesting).

const head = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'Thread head' });
// Worked on last, so without nesting it would come first.
const reply = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Thread reply', lastActivity: '2026-12-02T10:00:00.000Z' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000b3', title: 'Loose work' });
const groups = [
  { id: 'g-work', name: 'Work', repoRoot: PROJECT },
  { id: 'g-other', name: 'Other', repoRoot: PROJECT },
];
const onThreads = settingsFileWith('settings.json', { nesting: 'acme/threads/thread', unavailableItems: 'dim' });
/** Your pieces of work say otherwise than the threads, so a check sees which the list nests by. */
const fixture = {
  sessions: [head, reply, loose],
  history: { [head.id]: [], [reply.id]: [], [loose.id]: [] },
  pluginWindows: [THREADS],
  nestings: [THREAD_NESTING],
  sessionData: { 'acme/threads': { [head.id]: { head: true }, [reply.id]: { in: head.id } } },
  groupState: { groups, groupOf: { [head.id]: 'g-work', [reply.id]: 'g-work', [loose.id]: 'g-work' }, parents: [loose.id], parentOf: {} },
  settings: onThreads,
};

test("the list nests each thread's sessions under its head, the hub naming the nesting's head, and your pieces of work not at all", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(titlesIn(group(page, 'Work'))).toHaveText([head.title, reply.title, loose.title]);
  await expect(row(page, reply.title)).toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Thread of 1 session');
  await expect(row(page, loose.title).locator('.parent-mark')).toBeHidden();
});

test("a thread's session is drawn in its head's group, whatever its own group says", async ({ app, page }) => {
  await app.boot({ ...fixture, groupState: { ...fixture.groupState, groupOf: { [head.id]: 'g-work', [reply.id]: 'g-other' } } });
  await expect(titlesIn(group(page, 'Work'))).toHaveText([head.title, reply.title]);
  await expect(titlesIn(group(page, 'Other'))).toHaveCount(0);
});

test("a head's hub folds its thread", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, head.title).locator('.parent-mark').click();
  await expect(row(page, reply.title)).toBeHidden();
  await expect.poll(async () => (await app.saved())?.collapsedParents).toEqual([head.id]);
});

test("a thread's session cannot be moved to a group alone, since it moves with its head", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, reply.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Move to group')).toHaveAttribute('data-tooltip', 'It moves with its parent');
});

test("without the setting the list nests by your pieces of work, and the parents plugin's items are offered", async ({ app, page }) => {
  await app.boot({ ...fixture, settings: settingsFileWith('settings.json', {}), groupState: { ...fixture.groupState, parents: [head.id], parentOf: { [loose.id]: head.id } } });
  await expect(row(page, loose.title)).toHaveClass(/\bchild\b/);
  await expect(row(page, reply.title)).not.toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toHaveAttribute('aria-label', 'Parent of 1 session');
  await row(page, head.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Remove as parent')).toBeVisible();
});

test("while another plugin's nesting is drawn, the parents plugin's items are not offered", async ({ app, page }) => {
  await app.boot({ ...fixture, groupState: { ...fixture.groupState, parents: [head.id], parentOf: {} } });
  await row(page, head.title).locator('.session-kebab').click();
  await expect(menuItem(page, 'Finished')).toBeVisible();
  await expect(menuItem(page, 'Remove as parent')).toHaveCount(0);
});

test('a nesting no plugin in force declares nests nothing', async ({ app, page }) => {
  await app.boot({ ...fixture, nestings: [] });
  await expect(row(page, reply.title)).toBeVisible();
  await expect(row(page, reply.title)).not.toHaveClass(/\bchild\b/);
  await expect(row(page, head.title).locator('.parent-mark')).toBeHidden();
});
