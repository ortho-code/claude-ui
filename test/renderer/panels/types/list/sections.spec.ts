import type { Locator } from '@playwright/test';
import { expect, test } from '../../../support/harness';
import { token, topCornerFilled } from '../../../support/looks';
import { bootList } from './list';

// What a list section's heading shows of what the script printed.

test("a section's heading shows the section's tooltip, and a heading without one shows none", async ({ app, page }) => {
  await bootList(app, page, {
    version: 1,
    sections: [
      { title: 'scienta', tooltip: '~/development/scienta', items: [{ key: 'a', text: 'main' }] },
      { title: 'Clean', items: [{ key: 'b', text: 'tennis-calculator' }] },
    ],
  });
  const heading = (title: string): Locator => page.locator('.list-section .section-heading', { hasText: title });
  await heading('scienta').locator('.label').hover();
  await expect(page.locator('#tooltip')).toHaveText('~/development/scienta');
  await page.mouse.move(0, 0);
  await expect(page.locator('#tooltip')).toBeHidden();
  await expect(heading('Clean')).not.toHaveAttribute('data-tooltip');
});

test("a section's heading stays at the top of the list while its rows scroll under it, and goes with its section", async ({ app, page }) => {
  const rows = (prefix: string): { key: string; text: string }[] => Array.from({ length: 40 }, (_, at) => ({ key: `${prefix}${at}`, text: `${prefix} ${at}` }));
  await bootList(app, page, { version: 1, sections: [{ title: 'Due', items: rows('due') }, { title: 'Upcoming', items: rows('upcoming') }] });
  const body = page.locator('.list-body');
  const heading = (title: string): Locator => page.locator('.list-section .section-heading', { hasText: title });
  const topOf = (title: string): Promise<number> => heading(title).evaluate((el) => el.getBoundingClientRect().top);
  const bodyTop = await body.evaluate((el) => el.getBoundingClientRect().top);
  await body.evaluate((el) => (el.scrollTop = 400));
  expect(await topOf('Due')).toBeCloseTo(bodyTop, 0);
  // Scrolled into the second section, the first section's heading has gone up with it, and the second's is the one at the top.
  await page.locator('.list-row', { hasText: 'upcoming 10' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  expect(await topOf('Due')).toBeLessThan(bodyTop);
  expect(await topOf('Upcoming')).toBeCloseTo(bodyTop, 0);
  // The heading is drawn over the rows scrolling under it, not under them.
  const onTop = await heading('Upcoming').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  });
  expect(onTop).toBe(true);
});

test("a section's heading is rounded at rest and square along its top while pinned, so no row shows in its top corners", async ({ app, page }) => {
  const rows = Array.from({ length: 40 }, (_, at) => ({ key: `due${at}`, text: `due ${at}` }));
  await bootList(app, page, { version: 1, sections: [{ title: 'Due', items: rows }] });
  const heading = page.locator('.list-section .section-heading', { hasText: 'Due' });
  await expect.poll(() => topCornerFilled(heading)).toBe(false);
  await page.locator('.list-body').evaluate((el) => (el.scrollTop = 400));
  await expect.poll(() => topCornerFilled(heading)).toBe(true);
});

test("a section's heading is filled in the surface colour, and in the hover colour under the pointer", async ({ app, page }) => {
  await bootList(app, page, { version: 1, sections: [{ title: 'Due', items: [{ key: 'a', text: 'main' }] }] });
  const heading = page.locator('.list-section .section-heading', { hasText: 'Due' });
  const fill = (): Promise<string> => heading.evaluate((el) => getComputedStyle(el, '::before').backgroundColor);
  expect(await fill()).toBe(await token(page, '--surface'));
  await heading.locator('.label').hover();
  await expect.poll(fill).toBe(await token(page, '--surface-hover'));
});
