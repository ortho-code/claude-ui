import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drawnAs, readPlugin, runPlugin } from '@ortho-code/claude-ui-plugin-kit/testing';
import { expect, test } from 'vitest';
import { LIST_FILE, pageOf } from '../todo.js';

const todo = await readPlugin(path.resolve(import.meta.dirname, '..'));

test('the app reads the plugin without a problem', () => {
  expect(todo.problems).toEqual([]);
  expect(drawnAs(todo, 'acme/todo/todo', undefined, null).waitsOn).toBeNull();
});

test('a session an item names is linked to the item and its page', () => {
  const data = mkdtempSync(path.join(tmpdir(), 'acme-todo-'));
  writeFileSync(path.join(data, LIST_FILE), JSON.stringify([{ title: 'Fix the login', session: 'one' }]));
  const run = runPlugin(todo, { sessions: { one: [], two: [] }, data });
  if ('refused' in run) throw new Error(run.refused);
  expect(Object.keys(run.links)).toEqual(['one']);
  expect(run.links.one).toEqual([expect.objectContaining({ key: 'Fix the login', opens: { url: pageOf('Fix the login') } })]);
});
