import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, row, rowMark, session, test, type ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { forgeKey, forgeSaid, PR, readWithForge, type ForgePr } from '../forge';

// Each of this plugin's needs-you types marks the sessions linking a PR whose state a forge says changed to what the type asks, for the roles the type lists.
let pullRequests: PluginRead;
let forge: PluginRead;
test.beforeAll(async () => {
  ({ pullRequests, forge } = await readWithForge());
});

const mine = (...state: ForgePr['state']): ForgePr => ({ role: 'own', state });
const reviewed = (...state: ForgePr['state']): ForgePr => ({ role: 'reviewing', state });

const yours = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Your PR' });
const theirs = session({ id: '00000000-0000-4000-8000-0000000000f4', title: 'Their PR' });
const linked = { [yours.id]: [7], [theirs.id]: [8] };
const boot = (first: Record<number, ForgePr>): ExperimentalBoot => ({ plugins: [pullRequests, forge], runs: { [forge.name]: forgeSaid(linked, first) }, sessions: [yours, theirs], openSessions: [yours.id, theirs.id], history: { [yours.id]: [], [theirs.id]: [] } });
const dot = (on: Page, title: string): Locator => row(on, title).locator('.nudge');
const reasonsOf = (on: Page, id: string): Promise<unknown> => on.evaluate((key) => window.__claudeUiFixture.needsYou[key], id);

test('a PR merging marks its session as merged', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('merged'), 8: reviewed('merged') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merged');
  await expect(dot(on, theirs.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #8 — merged');
});

test('your PR turning approved with failing checks marks a reason for each, the failing checks first', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'approved', 'checks-failed'), 8: reviewed('open') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — checks failed, approved');
  const at = expect.any(Number);
  await expect.poll(() => reasonsOf(on, yours.id)).toEqual([
    { type: `${PR}.checks-failed`, at, link: { kind: PR, key: forgeKey(7) } },
    { type: `${PR}.approved`, at, link: { kind: PR, key: forgeKey(7) } },
  ]);
});

test('changes requested go once no reviewer asks for them any more', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open', { value: 'changes-requested', tokens: ['r1'] }), 8: reviewed('open') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — changes requested');
  await app.run(forge, forgeSaid(linked, { 7: mine('open'), 8: reviewed('open') }));
  await expect(dot(on, yours.title)).not.toHaveClass(/\bneeds\b/);
});

test('approved marks when your PR turns approved, and not again when it shows again after a push', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'approved'), 8: reviewed('open') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — approved');
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'approved', 'checks-running'), 8: reviewed('open') }));
  await expect(rowMark(on, yours.title, PR)).toHaveAttribute('data-tooltip', /checks running/);
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'approved'), 8: reviewed('open') }));
  await expect(rowMark(on, yours.title, PR)).toHaveAttribute('data-tooltip', /1 approved/);
  expect((await app.calls('markNeedsYou')).length).toBe(1);
});

test('a closed PR opened again marks as reopened', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('closed'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open'), 8: reviewed('open') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — reopened');
});

test('a conflict marks the session linking your own PR, not the one linking a PR you review', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'conflict'), 8: reviewed('open', 'conflict') }));
  await expect(dot(on, yours.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict');
  await expect(dot(on, theirs.title)).not.toHaveClass(/\bneeds\b/);
});

test('a PR you review marks its session for new commits since your review, and for your review asked again, and your own PR marks for neither', async ({ app, page: on }) => {
  await app.boot(boot({ 7: mine('open'), 8: reviewed('open') }));
  await app.run(forge, forgeSaid(linked, { 7: mine('open', 'new-commits', 'review-asked'), 8: reviewed('open', 'new-commits', 'review-asked') }));
  await expect(dot(on, theirs.title)).toHaveAttribute('data-tooltip', 'Needs you — PR #8 — new commits since your review, your review asked again');
  await expect(dot(on, yours.title)).not.toHaveClass(/\bneeds\b/);
});
