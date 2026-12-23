import { session } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { tab, tabLabel, tabLabels } from '../../../../support/window';
import { tabsKept } from '../../../../support/tabs';

// Dragging a tab moves it within its own row, and the order is yours from then on: kept for the next launch (docs/architecture/ui-conventions.md § Traps worth knowing).
const first = session({ id: '00000000-0000-4000-8000-0000000000b1', title: 'First tab' });
const second = session({ id: '00000000-0000-4000-8000-0000000000b2', title: 'Second tab' });
const fixture = {
  sessions: [first, second],
  activeProject: null,
  openSessions: [first.id, second.id],
  history: { [first.id]: [], [second.id]: [] },
};


test('a tab dragged before another moves there, in the bar and in what is kept', async ({ app, page }) => {
  await app.boot(fixture);
  // Started, so the running sessions are kept in the new order too.
  for (const s of [first, second]) await tabLabel(page, s.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
  await expect(tabLabels(page)).toHaveText([first.title, second.title]);

  const from = (await tab(page, second.title).boundingBox())!;
  const to = (await tab(page, first.title).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 4, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();

  await expect(tabLabels(page)).toHaveText([second.title, first.title]);
  await expect.poll(async () => (await tabsKept(app))?.open).toEqual([second.id, first.id]);
});

// A hand on a mouse or a trackpad moves a pixel or two during a press, and that is still a click: a drag starts only past a few pixels.
test('a press on a tab that moves a couple of pixels before its release still chooses the tab', async ({ app, page }) => {
  await app.boot({ ...fixture, activeSession: first.id });
  await expect(tab(page, first.title)).toHaveClass(/\bactive\b/);

  const at = (await tabLabel(page, second.title).boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2 + 2, at.y + at.height / 2 + 1, { steps: 2 });
  await page.mouse.up();

  await expect(tab(page, second.title)).toHaveClass(/\bactive\b/);
  await expect(tabLabels(page)).toHaveText([first.title, second.title]);
});

// A status arriving mid-drag is drawn once the tab drops, rather than drawing the bar under the drag and undoing it.
test('a tab dragged while a status arrives still moves, and the status shows once it drops', async ({ app, page }) => {
  await app.boot(fixture);
  for (const s of [first, second]) await tabLabel(page, s.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);

  const from = (await tab(page, second.title).boundingBox())!;
  const to = (await tab(page, first.title).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 30, to.y + to.height / 2, { steps: 6 });
  expect(await app.emit('onSessionStatus', first.id, 'busy', '', '')).toBe(1);
  await page.mouse.move(to.x + 4, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();

  await expect(tabLabels(page)).toHaveText([second.title, first.title]);
  await expect(tab(page, first.title).locator('.nudge')).toHaveClass(/\bbusy\b/);
});
