/* global window, document -- a plugin's window code runs in the window, where both are given */
// A plugin with window code, written as a person's own would be: plain JavaScript, importing nothing of the app.
// It opens a text file in a drawer entry of its own, Notes, and throws on a file whose name holds "throw", so a check can see the app take a throw; and it draws the panels of its type notes.

window.notepadImports = (window.notepadImports ?? 0) + 1;

export function activate(app) {
  const view = document.createElement('div');
  view.className = 'notepad';
  let held = null;
  app.open.register('file', (file) => {
    if (file.path.includes('throw')) throw new Error(`notepad could not open ${file.path}`);
    if (file.path.includes('empty')) return app.notes.problem(`${file.path} is empty`);
    view.textContent = `Notepad: ${file.path}`;
    held ??= app.drawer.hold(view, { icon: 'file', label: 'Notes', count: () => 1, open: () => app.drawer.show(view), close: () => app.drawer.hide(view) });
    app.drawer.show(view);
    app.drawer.bringIntoView();
  });
  app.panels.register('notes', {
    mount: ({ el, options }) => {
      el.textContent = `${options.greeting ?? 'Hello'} from the notes panel`;
      // The app's own menu, from the kit of its look.
      el.addEventListener('click', () => app.look.openMenu(el, [{ label: 'Count the words', onSelect: () => void app.main.call('words', el.textContent) }]));
      app.main.on('counted', (text) => (el.dataset.counted = text));
      void app.main.call('words', 'one two three').then((words) => (el.dataset.words = String(words)));
      return { setVisible: (visible) => el.classList.toggle('notes-on-show', visible) };
    },
  });
  return { opened: () => view.textContent };
}
