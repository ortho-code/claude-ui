/* global window, document -- a plugin's window code runs in the window, where both are given */
// A plugin with window code, written as a person's own would be: plain JavaScript, importing nothing of the app.
// It opens a text file in a drawer entry of its own, Notes, following the changes of the checkout of the session on show from then on, and throws on a file whose name holds "throw", and from its panel menu's Throw, so a check can see the app take a throw; it draws the panels of its type notes; and in a window of its own it says what it was opened with and what it hears.

window.notepadImports = (window.notepadImports ?? 0) + 1;

export function activate(app) {
  if (app.windows.self !== 'main') {
    const here = document.createElement('div');
    here.className = 'notepad-window';
    here.textContent = `Notepad window ${app.windows.self}: ${app.windows.data()}`;
    document.body.append(here);
    app.windows.setTitle('Notes');
    app.windows.on((message, from) => (here.dataset.heard = `${from}: ${message}`));
    app.windows.send('main', 'ready');
    return null;
  }
  const view = document.createElement('div');
  view.className = 'notepad';
  let held = null;
  let following = null;
  app.openers.register('file', (file) => {
    if (file.path.includes('throw')) throw new Error(`notepad could not open ${file.path}`);
    if (file.path.includes('empty')) return app.problem(`${file.path} is empty`);
    view.textContent = `Notepad: ${file.path}`;
    held ??= app.drawer.hold(view, { icon: 'file', label: 'Notes', count: () => 1, open: () => app.drawer.show(view), close: () => app.drawer.hide(view) });
    app.drawer.show(view);
    app.drawer.bringIntoView();
    const root = app.sessions.shown()?.repoRoot;
    if (root && !following) following = app.checkouts.follow(root, 'since', (read) => (view.dataset.changes = read.kind === 'summary' ? read.summary.files.map((changed) => changed.path).join(' ') : read.error));
  });
  app.panels.register('notes', {
    mount: (slot, host) => {
      // What its host holds, for a check.
      window.notepadHost = Object.keys(host).sort();
      window.notepadPrepare = (given) => host.prepare(given, { name: 'notes', options: [{ name: 'cwd', kind: 'path', against: 'context', must: 'directory' }], exactlyOne: [] });
      const el = document.createElement('div');
      el.className = 'notes';
      const options = slot.entry?.options ?? {};
      el.textContent = `${options.greeting ?? 'Hello'} from the notes panel`;
      // The app's own menu, from the kit of its look.
      el.addEventListener('click', () =>
        app.look.openMenu(el, [
          { label: 'Count the words', onSelect: () => void app.main.call('words', el.textContent).catch(() => undefined) },
          { label: 'Open in a window', onSelect: () => void app.windows.open({ title: 'Notes', data: el.textContent }).then((id) => (el.dataset.window = String(id))) },
          {
            label: 'Throw',
            onSelect: () => {
              throw new Error('notepad threw from a menu');
            },
          },
        ]),
      );
      app.windows.on((message, from) => (el.dataset.heard = `${from}: ${message}`));
      app.main.on('counted', (text) => (el.dataset.counted = text));
      void app.main.call('words', 'one two three').then((words) => (el.dataset.words = String(words)), () => undefined);
      return { el, refresh: () => (el.dataset.refreshed = String(Number(el.dataset.refreshed ?? 0) + 1)), contextChanged: () => undefined, recheck: () => undefined, unmount: () => undefined, setVisible: (visible) => el.classList.toggle('notes-on-show', visible) };
    },
  });
  return { opened: () => view.textContent };
}
