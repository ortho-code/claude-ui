import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import type { Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '../../../packages/plugin-kit/src/testing';
import { expect, listPlugin, panelRow, PROJECT, test, withList } from '../../../packages/plugin-kit/src/window/experimental';

// The plugin kit's window part runs a plugin's main code on Node, in a worker of its own as the app does, with a data folder and an environment, and fails a check whose plugin's main code failed.

let ledger: PluginRead;
test.beforeAll(async () => {
  ledger = await readPlugin(path.resolve(__dirname, '../../fixtures/plugins/acme/ledger'));
});

/** Call the ledger's main code from its window code; what it answers, or the message it fails with. */
const call = (page: Page, method: string, ...args: unknown[]): Promise<unknown> =>
  page.evaluate(
    ([name, given]) => (window as unknown as { acmeLedger: { call(method: string, ...args: unknown[]): Promise<unknown> } }).acmeLedger.call(name, ...given).catch((error: unknown) => (error as Error).message),
    [method, args] as const,
  );

test('a plugin’s main code uses Node, its data folder its own and empty', async ({ app, page }) => {
  await app.boot({ plugins: [ledger] });
  expect(await call(page, 'lines')).toEqual([]);
  await call(page, 'write', 'rent');
  expect(await call(page, 'lines')).toEqual(['rent']);
});

test('a plugin’s main code that starts again within a check finds its data, and in the next boot an empty folder', async ({ app, page }) => {
  await app.boot({ plugins: [ledger] });
  await call(page, 'write', 'rent');
  expect(await app.emit('onPluginMainStopped', ledger.name, 'its host stopped')).toBe(1);
  expect(await call(page, 'lines')).toEqual(['rent']);
  await app.boot({ plugins: [ledger] });
  expect(await call(page, 'lines')).toEqual([]);
});

test('a check gives a plugin’s main code its data folder, which stays after it, and variables', async ({ app, page }) => {
  const data = mkdtempSync(path.join(tmpdir(), 'ledger-'));
  writeFileSync(path.join(data, 'ledger.txt'), 'rent\n');
  await app.boot({ plugins: [ledger], mains: { [ledger.name]: { data, env: { LEDGER_CURRENCY: 'EUR' } } } });
  await call(page, 'write', 'tea');
  expect(await call(page, 'lines')).toEqual(['rent', 'tea']);
  expect(readFileSync(path.join(data, 'ledger.txt'), 'utf8')).toBe('rent\ntea\n');
  expect(await call(page, 'variable', 'LEDGER_CURRENCY')).toBe('EUR');
  rmSync(data, { recursive: true });
});

test('a plugin’s main code keeps a base for a project and reads it back, and is refused a project that is no path', async ({ app, page }) => {
  await app.boot({ plugins: [ledger] });
  expect(await call(page, 'bases', PROJECT)).toEqual({ project: null, branches: {} });
  await call(page, 'keepBase', PROJECT, 'v1');
  expect(await call(page, 'bases', PROJECT)).toEqual({ project: 'v1', branches: {} });
  expect(await call(page, 'bases', 7)).toBe('repoRoot is not a path');
});

test('a map and a set reach a plugin’s main code and come back as they are in the app', async ({ app, page }) => {
  await app.boot({ plugins: [ledger] });
  const totals = await page.evaluate(async () => {
    const main = (window as unknown as { acmeLedger: { call(method: string, ...args: unknown[]): Promise<unknown> } }).acmeLedger;
    const answer = await main.call('totals', new Map([['rent', new Set([1, 2])], ['tea', new Set([3])]]));
    return answer instanceof Map ? [...(answer as Map<string, number>)] : String(answer);
  });
  expect(totals).toEqual([['rent', 2], ['tea', 1]]);
});

test('a check whose plugin’s main code stopped fails, though the window goes on', async ({ app, page }) => {
  test.fail();
  await app.boot({ plugins: [ledger] });
  await page.evaluate(() => void (window as unknown as { acmeLedger: { call(method: string): Promise<unknown> } }).acmeLedger.call('crash').catch(() => undefined));
  await page.locator('.panel-note').getByText("acme/ledger's main code stopped (its main code stopped: the ledger is torn), and starts again.").waitFor();
});

test('a check whose plugin’s main code logged an error fails', async ({ app, page }) => {
  test.fail();
  await app.boot({ plugins: [ledger] });
  await call(page, 'log', 'error', 'the sums are off');
});

test('a check whose plugin’s main code logged a warning passes', async ({ app, page }) => {
  await app.boot({ plugins: [ledger] });
  await call(page, 'log', 'warn', 'the ledger is nearly full');
});

test('a boot names a plugin without main code, or a panel type without a script, only by mistake', async ({ app, page }) => {
  const list = await listPlugin();
  await expect(app.boot({ plugins: [ledger, list], mains: { [list.name]: {} } })).rejects.toThrow('mains names acme/list, which is no plugin in this check with main code');
  await expect(app.boot({ plugins: [ledger, list], printed: { 'acme/list/row': {} } })).rejects.toThrow('printed names acme/list/row, which is no panel type in this check with a script');
  await app.boot({ plugins: [ledger, list], ...withList([{ text: 'Rent' }]) });
  await expect(panelRow(page, 'Rent')).toBeVisible();
});
