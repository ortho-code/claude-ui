import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';

/** Copy session id's window code, loaded as the window starts, since nothing else would load a plugin that only adds to a session's menu. */
export function activate(app: AppApi): void {
  app.actions.register({
    id: 'copy',
    place: 'copy',
    finished: true,
    item: (session) => ({
      // The short id shows here rather than on the row: this is where you come looking for it, and the item both displays it and copies the full one.
      label: `Copy session id (${session.id.slice(0, 8)})`,
      run: () => void app.look.copyText(session.id, 'Session id copied.'),
    }),
  });
}
