import type { Locator, Page } from '@playwright/test';
import type { OpenStatus, Status } from '../../../../../../bundled/plugins/claude-ui/github/status';
import { HOME, session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, row, titles } from '../../../../support/window';
import { artifactsReport, githubSaid, type TestArtifact } from '../../../../../plugins';

// What a session touches, its PRs and its artifacts, drawn side by side on one row, in its menus and in queries, each kind as the app draws it (docs/architecture/sessions.md § Reading sessions).
const MINUTE = 60_000;
const pr = (repository: string, number: number): string => `https://github.com/${repository}/pull/${number}`;
const artifact = (name: string, title: string, seq: number | null): TestArtifact => ({ url: `https://claude.ai/artifact/${name}`, title, seq, source: `${HOME}/pad/${name}.html`, at: '2026-12-01T10:00:00.000Z' });
const openFailing: OpenStatus = { state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'failed', conflict: false, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [], title: 'Faster parser' };

const mockup = artifact('mockup', 'Panel Mockup', 2);
const early = artifact('early', 'Early Page', null);
const both = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Touched both', goneFiles: [early.source] });
const prOnly = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Touched a PR' });
const artifactOnly = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Touched an artifact' });
const none = session({ id: '00000000-0000-4000-8000-0000000000c4', title: 'Touched nothing' });
const all = [both, prOnly, artifactOnly, none];
const fixture = {
  sessions: all,
  pluginLinks: [
    artifactsReport({ [both.id]: [mockup, early], [artifactOnly.id]: [artifact('single', 'Single Page', 1)] }),
    ...githubSaid(
      { [both.id]: [pr('acme/app', 7), pr('other/lib', 12)], [prOnly.id]: [pr('acme/app', 3)] },
      {
        [pr('acme/app', 7)]: { state: 'merged', role: 'own', title: 'Ship it', settledAt: '2026-09-29T12:02:00Z' },
        [pr('other/lib', 12)]: openFailing,
        [pr('acme/app', 3)]: { state: 'closed', role: 'other', title: 'Old idea', settledAt: '2026-09-28T09:00:00Z' },
      } satisfies Record<string, Status>,
    ),
  ],
  history: Object.fromEntries(all.map((s) => [s.id, []])),
  diskFiles: [mockup.source],
};
const ACTIVE = Date.parse(both.lastActivity);

type Mark = { hidden: true } | { text: string; classes: string; tooltip: string | null };

/** A mark as drawn: hidden, or its text, its classes and its tooltip. */
const markOf = (mark: Locator): Promise<Mark> =>
  mark.evaluate((el): Mark => ((el as HTMLElement).hidden ? { hidden: true } : { text: el.textContent, classes: el.getAttribute('class') ?? '', tooltip: el.getAttribute('data-tooltip') }));

const prMark = (text: string, tone: string, tooltip: string): Mark => ({ text, classes: `menu-badge pr-badge link-ink tone-${tone}`, tooltip });
const artifactMark = (text: string, tooltip: string): Mark => ({ text, classes: 'menu-badge artifact-badge', tooltip });
const HIDDEN: Mark = { hidden: true };

/** The items of the menu open on top, each its parts' classes and words, and the label of the button at its end where it has one. */
const menuOnTop = (page: Page): Promise<{ parts: [string, string][]; trail: string | null }[]> =>
  page.locator('.kebab-menu').last().evaluate((menu) =>
    [...menu.querySelectorAll('button.menu-row')].map((button) => ({
      parts: [...button.children].map((part): [string, string] => [part.getAttribute('class') ?? '', part.textContent]),
      trail: button.parentElement?.classList.contains('menu-row-pair') ? (button.nextElementSibling?.getAttribute('aria-label') ?? null) : null,
    })),
  );

async function closeMenus(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);
  await expect(page.locator('.kebab-menu')).toHaveCount(0);
}

test('a row draws its PR mark and its artifact mark, each its own count, colour and tooltip', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(row(page, both.title).locator('.pr-badge')).toHaveClass(/tone-danger/);
  const marks = async (title: string): Promise<unknown> => ({ pr: await markOf(row(page, title).locator('.pr-badge')), artifact: await markOf(row(page, title).locator('.artifact-badge')) });
  expect({ both: await marks(both.title), prOnly: await marks(prOnly.title), artifactOnly: await marks(artifactOnly.title), none: await marks(none.title) }).toEqual({
    both: {
      pr: prMark('2', 'danger', '2 PRs linked to this session — 1 with failing checks — click to list them'),
      artifact: artifactMark('2', '2 artifacts published in this session — click to list them'),
    },
    prOnly: { pr: prMark('1', 'muted', '1 PR linked to this session — 1 closed — click to list them'), artifact: HIDDEN },
    artifactOnly: { pr: HIDDEN, artifact: artifactMark('1', '1 artifact published in this session — click to list them') },
    none: { pr: HIDDEN, artifact: HIDDEN },
  });
});

test("each mark lists its own kind, and the session's options list both, alike from the row and from the tab", async ({ app, page }) => {
  await app.boot({ ...fixture, openSessions: [both.id] });
  await expect(row(page, both.title).locator('.pr-badge')).toHaveClass(/tone-danger/);

  await row(page, both.title).locator('.pr-badge').click();
  const prList = await menuOnTop(page);
  await closeMenus(page);
  await row(page, both.title).locator('.artifact-badge').click();
  const artifactList = await menuOnTop(page);
  await closeMenus(page);
  expect({ prList, artifactList }).toEqual({
    prList: [
      { parts: [['nudge link-dot link-ink tone-muted', ''], ['menu-item-label', '#7 · Ship it'], ['menu-item-detail', 'acme/app · merged di 29 sep, 14:02']], trail: null },
      { parts: [['nudge link-dot link-ink tone-danger', ''], ['menu-item-label', '#12 · Faster parser'], ['menu-item-detail', 'other/lib · checks failed']], trail: null },
    ],
    artifactList: [
      { parts: [['menu-item-label', 'Panel Mockup · v2']], trail: 'Open in browser' },
      { parts: [['menu-item-label muted', 'Early Page']], trail: 'Open in browser' },
    ],
  });

  for (const kebab of [row(page, both.title).locator('.session-kebab'), page.locator('.tab', { hasText: both.title }).locator('.tab-kebab')]) {
    await kebab.click();
    const labels = await page.locator('.kebab-menu').last().locator('.menu-item-label').allTextContents();
    expect(labels.filter((label) => /^(PRs|Artifacts)/.test(label))).toEqual(['Artifacts (2)', 'PRs (2)']);
    await page.locator('.kebab-menu button', { hasText: 'PRs (2)' }).click();
    expect(await menuOnTop(page)).toEqual(prList);
    await page.locator('.kebab-menu button', { hasText: 'Artifacts (2)' }).click();
    expect(await menuOnTop(page)).toEqual(artifactList);
    await closeMenus(page);
  }
});

test("a row's tooltip names its PRs with what GitHub said, and not its artifacts", async ({ app, page }) => {
  await page.clock.install({ time: ACTIVE + 5 * MINUTE });
  await app.boot(fixture);
  await expect(row(page, both.title).locator('.pr-badge')).toHaveClass(/tone-danger/);
  expect((await row(page, both.title).getAttribute('data-tooltip'))?.split('\n')).toEqual([
    'Touched both',
    '5 min ago · Opus 5.5',
    'Last active: wo 30 sep, 10:00',
    '#7 · Ship it — acme/app · merged di 29 sep, 14:02',
    '#12 · Faster parser — other/lib · checks failed',
  ]);
});

test('has:, is:ready-to-finish and free words find sessions by their PRs and artifacts', async ({ app, page }) => {
  await app.boot(fixture);
  await expect(row(page, both.title).locator('.pr-badge')).toHaveClass(/tone-danger/);
  const found: Record<string, string[]> = {};
  for (const query of ['has:pr', 'has:artifact', 'is:ready-to-finish', 'faster', 'other/lib#12', 'mockup']) {
    await page.locator('#search').fill(query);
    await expect(page.locator('#search')).toHaveValue(query);
    found[query] = await titles(page).allTextContents();
  }
  expect(found).toEqual({
    'has:pr': [both.title, prOnly.title],
    'has:artifact': [both.title, artifactOnly.title],
    'is:ready-to-finish': [prOnly.title],
    faster: [both.title],
    'other/lib#12': [both.title],
    // An artifact's title is no free word.
    mockup: [],
  });
});

test("a section that leaves out a kind's mark leaves out that kind's alone, and the view card names it by what the kind calls its links", async ({ app, page }) => {
  const quiet = { id: 'quiet', name: 'Quiet', query: '', sections: [{ id: 'all', name: 'All', query: '', sort: 'activity', lines: 'time', hides: ['pr'] }] };
  await app.boot({ ...fixture, yourViews: [{ name: 'quiet.jsonc', json: quiet }] });
  await pickView(page, 'Quiet');
  await expect(row(page, both.title).locator('.artifact-badge')).toBeVisible();
  await expect(row(page, both.title).locator('.pr-badge')).toBeHidden();
  await page.locator('#view-card-toggle').click();
  await expect(page.locator('#view-card .view-card-section')).toContainText('PRs');
});

test("the query's help lists has:'s values and the PR fields among the fields, in their order", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#filter-toggle').click();
  await page.locator('#filters-card #query-help > summary').click();
  const help = page.locator('#filters-card #query-help');
  await expect(help.locator('h3')).toHaveText(['Syntax', 'Fields']);
  const fields = (await help.locator('tr code').allTextContents()).filter((code) => /^[\w.]+:$/.test(code));
  const has = await help.locator('tr', { has: page.locator('code', { hasText: /^has:$/ }) }).locator('.query-help-value').allTextContents();
  const pills = await page.locator('.facet-pills button').allTextContents();
  expect({ fields, has, pills }).toEqual({
    fields: ['is:', 'has:', 'status:', 'needs:', 'project:', 'group:', 'title:', 'active:', 'kept:', 'due:', 'pr:', 'pr.state:', 'pr.forge:'],
    has: ['artifact', 'pr', 'note'],
    pills: ['Working', 'Running', 'Set aside', 'Artifact', 'PR', 'Siblings', 'Pinned', 'Noted', 'Worktree', 'Folder gone', 'Any', 'Today', '7d', '30d', 'Custom', 'Pick a start and end date'],
  });
});
