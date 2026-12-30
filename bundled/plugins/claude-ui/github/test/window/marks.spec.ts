import path from 'node:path';
import { readPlugin, runPlugin, type PluginRead, type RunResult } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, row, rowMark, session, test } from '@ortho-code/claude-ui-plugin-kit/window';
import { fakeGhProgram } from '../fake-gh';
import { CONFLICTED, linked } from '../prs';
import { said } from '../said';
import { PR } from '../../session-links';
import { withKnownConflict, type OpenStatus, type Status } from '../../status';

const DIR = path.resolve(__dirname, '../..');
let github: PluginRead;
let pullRequests: PluginRead;
test.beforeAll(async () => {
  github = await readPlugin(DIR);
  pullRequests = await readPlugin(path.resolve(DIR, '../pull-requests'));
});

const fixing = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'Fixing the login' });

test('your PR GitHub says conflicts draws its mark red on the session’s row', async ({ app, page }) => {
  const run = runPlugin(github, { sessions: { [fixing.id]: [linked(7)] }, requires: [pullRequests], env: fakeGhProgram({ 'acme/app#7': CONFLICTED }).env });
  await app.boot({ plugins: [pullRequests, github], runs: { [github.name]: run }, sessions: [fixing] });
  await expect(rowMark(page, fixing.title, PR)).toHaveClass(/\btone-danger\b/);
});

// GitHub working a conflict out again after a push says nothing yet, so the plugin reads it against what it saw before (`withKnownConflict`), and only its answer of no conflict takes the reason off.
test('a conflict stays while GitHub works it out again, and goes once GitHub says there is none', async ({ app, page }) => {
  const url = 'https://github.com/acme/app/pull/7';
  const open = (conflict: boolean | null): Status => ({ state: 'open', role: 'own', draft: false, review: 'review-required', checks: 'passed', conflict, approvals: 0, newCommits: false, reviewAsked: false, changesRequested: [] }) satisfies OpenStatus;
  let seen: Status | undefined;
  const run = (conflict: boolean | null): RunResult => {
    seen = withKnownConflict(open(conflict), seen);
    return said({ [fixing.id]: [url] }, { [url]: seen });
  };
  await app.boot({ plugins: [pullRequests, github], runs: { [github.name]: run(false) }, sessions: [fixing], openSessions: [fixing.id] });
  const dot = row(page, fixing.title).locator('.nudge');
  await app.run(github, run(true));
  await expect(dot).toHaveAttribute('data-tooltip', 'Needs you — PR #7 — merge conflict');
  await app.run(github, run(null));
  await expect(dot).toHaveClass(/\bneeds\b/);
  await app.run(github, run(false));
  await expect(dot).not.toHaveClass(/\bneeds\b/);
});
