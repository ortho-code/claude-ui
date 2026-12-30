import type { AppApi, SessionInfo } from '@ortho-code/claude-ui-plugin-kit/app';
import { callsTo } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import { pageOf, type TodoMainCalls } from './todo.js';
import './marks.css';

/** What the plugin keeps of its own: whether its marks are hidden. */
const HIDDEN = { marks: 'hidden' };

export function activate(app: AppApi): void {
  const main = callsTo<TodoMainCalls>(() => app.main);
  const titleOf = (session: SessionInfo): string | undefined => app.sessionData.get(session.id) as string | undefined;
  const add = async (session: SessionInfo): Promise<void> => {
    const title = (await app.look.promptText({ title: `Todo: ${session.title}`, value: titleOf(session) ?? '', ok: 'Add' }))?.trim();
    if (!title) return;
    const count = await main('add', { title, session: session.id });
    await app.sessionData.keep(session.id, title);
    app.look.toast(`${count} on your todo list`);
  };
  app.actions.register({ id: 'add', place: 'organise', item: (session) => ({ label: 'Add to your todo list…', run: () => add(session) }) });
  app.actions.register({
    id: 'marks',
    place: 'organise',
    item: () => {
      const hidden = app.data.get() !== undefined;
      return { label: hidden ? 'Show todo marks' : 'Hide todo marks', run: () => app.data.keep(hidden ? null : HIDDEN) };
    },
  });
  app.actions.register({
    id: 'copy',
    place: 'copy',
    item: (session) => {
      const title = titleOf(session);
      return title === undefined ? null : { label: 'Copy todo item', run: () => navigator.clipboard.writeText(title) };
    },
  });
  // A session is drawn again as its own part changes, not as the plugin's data does, so hiding the marks takes the mark off.
  let takeOff: (() => void) | null = null;
  const drawMarks = (): void => {
    takeOff?.();
    takeOff = app.data.get() !== undefined ? null : app.marks.register({
      id: 'item',
      icon: 'check',
      of: (session) => {
        const title = titleOf(session);
        return title === undefined ? null : { mark: { tooltip: title, press: () => app.openers.openLink(pageOf(title), session.cwd) } };
      },
    });
  };
  drawMarks();
  app.data.watch(drawMarks);
}
