import { exitLater, expect, row, session, tab, tabs, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import { tabsKept, tabsWrites } from './tabs';

// What the tabs keep across a quit and put back at launch.
const one = session();
// A tab on show has its history read; what it holds is not what is checked here.
const fixture = { history: { [one.id]: [] } };
// The stand-in numbers the ptys it starts from 1, and the default layout starts no shell, so the first claude is 1.
const FIRST = 1;

test("the tabs keep their open tabs as they were when the app quits: the exits the quit causes close none of them", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, one.title).click();
  await expect.poll(async () => (await tabsKept(app))?.open).toEqual([one.id]);
  const writes = (await tabsWrites(app)).length;
  await exitLater(page);

  expect(await app.emit('onQuitting')).toBe(1);
  await app.emit('onTerminalExit', FIRST, 0);
  await expect(tab(page, one.title)).toHaveCount(0);
  expect(await tabsWrites(app)).toHaveLength(writes);
});

test('the tabs restored at launch are drawn once, not once per tab', async ({ app, page }) => {
  const two = session({ id: '00000000-0000-4000-8000-000000000002', title: 'Second session' });
  const three = session({ id: '00000000-0000-4000-8000-000000000003', title: 'Third session' });
  // Counted from before the window's own scripts run: every drawing of the bar builds its rows afresh, and these three share one row.
  await page.addInitScript(() => {
    const drawn: Node[] = [];
    (window as unknown as { __rowsDrawn: Node[] }).__rowsDrawn = drawn;
    new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) if (node instanceof Element && node.matches('.tab-project')) drawn.push(node);
    }).observe(document, { childList: true, subtree: true });
  });
  await app.boot({ sessions: [one, two, three], openSessions: [one.id, two.id, three.id], activeSession: three.id, history: { [one.id]: [], [two.id]: [], [three.id]: [] } });
  // The restore's last step: the tab you left off in, selected.
  await expect(tab(page, three.title)).toHaveClass(/\bactive\b/);
  await expect(tabs(page)).toHaveCount(3);
  expect(await page.evaluate(() => (window as unknown as { __rowsDrawn: Node[] }).__rowsDrawn.length)).toBe(1);
});
