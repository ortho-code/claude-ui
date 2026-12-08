import path from 'node:path';
import { readPlugin, runPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';
import { expect, rowMark, session, test } from '@claude-ui/plugin-kit/window';
import { fakeGhProgram } from '../fake-gh';
import { CONFLICTED, linked } from '../prs';

const DIR = path.resolve(__dirname, '../..');
let github: PluginRead;
let pullRequests: PluginRead;
test.beforeAll(async () => {
  github = await readPlugin(DIR);
  pullRequests = await readPlugin(path.resolve(DIR, '../pull-requests'));
});

const fixing = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Fixing the login' });

test('your PR GitHub says conflicts draws its mark red on the session’s row', async ({ app, page }) => {
  const run = runPlugin(github, DIR, { sessions: { [fixing.id]: [linked(7)] }, requires: [pullRequests], env: fakeGhProgram({ 'acme/app#7': CONFLICTED }).env });
  await app.boot({ plugins: [pullRequests, github], runs: { [github.name]: run }, sessions: [fixing] });
  await expect(rowMark(page, fixing.title, 'pr')).toHaveClass(/\btone-danger\b/);
});
