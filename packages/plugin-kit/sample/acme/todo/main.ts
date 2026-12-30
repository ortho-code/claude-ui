import { answerAll, DataFile, tieToHost, type HostApi } from '@ortho-code/claude-ui-plugin-kit/main';
import { itemsOf, LIST_FILE, type TodoMainCalls } from './todo.js';

const list = new DataFile(LIST_FILE, itemsOf, 'todo');

export function activate(host: HostApi): void {
  tieToHost(host);
  list.in(host.plugin.data);
  answerAll<TodoMainCalls>(host.window, {
    add: async (item) => {
      await list.change((items) => [...items.filter((each) => each.session !== item.session), item]);
      return (await list.read()).length;
    },
  });
}
