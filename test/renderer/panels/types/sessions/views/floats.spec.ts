import { PROJECT, session, startingOn } from '../../../../support/fixture';
import { expect, test } from '../../../../support/harness';
import { pickView, titles } from '../../../../support/window';

// A view's `floats` (docs/architecture/session-list.md § Views with sections): the rows its query holds of come first in each group, or in the whole list where it is flat, the rest in the view's order; a view without it floats nothing.
const newest = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Newest' });
const middle = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Middle, asking' });
const oldest = session({ id: '00000000-0000-4000-8000-0000000000f3', title: 'Oldest, in a worktree', worktree: 'feature-x' });
const fixture = { sessions: [newest, middle, oldest], activeProject: PROJECT, statuses: { [middle.id]: 'waiting' } };
/** A view of yours named `name`, of every session, last worked on first, with `more`. */
const yours = (name: string, more: object): { yourViews: { name: string; json: object }[] } => ({ yourViews: [{ name: 'mine.jsonc', json: { id: 'mine', name, query: '', sort: 'activity', ...more } }] });

test('a view by project that floats a query draws the rows it holds of first in their section', async ({ app, page }) => {
  await app.boot({ ...fixture, ...yours('Worktrees first', { groupBy: 'project', floats: 'is:worktree' }) });
  await pickView(page, 'Worktrees first');
  await expect(titles(page)).toHaveText([oldest.title, newest.title, middle.title]);
});

test('a view by project without floats, as Finished is, keeps every row in its order', async ({ app, page }) => {
  await app.boot({ ...fixture, finished: { [newest.id]: 3, [middle.id]: 2, [oldest.id]: 1 }, ...startingOn('done') });
  await expect(titles(page)).toHaveText([newest.title, middle.title, oldest.title]);
});

test('a flat view floats the rows its query holds of, and no others', async ({ app, page }) => {
  await app.boot({ ...fixture, ...yours('Asking first', { groupBy: 'none', floats: 'is:asking' }) });
  await pickView(page, 'Asking first');
  await expect(titles(page)).toHaveText([middle.title, newest.title, oldest.title]);
});
