/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that adds an item to each place of a session's menu.
// A press records the item's name in `window.acmePressed`; `window.acmeThrow` set makes the `leave` item throw as it is asked for, `window.acmeNoReason` makes `no-reason` unavailable without a reason, and `window.acmeBadBefore` gives it a `before` that is no list, on a rule between items where it is `'separator'`.

export function activate(app) {
  const pressed = (name) => () => (window.acmePressed = [...(window.acmePressed ?? []), name]);
  app.actions.register({ id: 'where', place: 'open', item: (_, { surface }) => ({ label: `Acme on ${surface}`, run: pressed('where') }) });
  app.actions.register({ id: 'only-fixing', place: 'linked', item: (session) => (session.title === 'Fix the importer' ? { label: 'Acme only here', run: pressed('only-fixing') } : null) });
  app.actions.register({ id: 'not-today', place: 'organise', item: () => ({ label: 'Acme not today', unavailable: 'Not today', run: pressed('not-today') }) });
  // Registered before `copy-a`, which its full name sorts after.
  app.actions.register({ id: 'copy-x', place: 'copy', finished: true, item: () => ({ label: 'Acme copy x', run: () => void app.look.copyText('acme text', 'Acme text copied.') }) });
  app.actions.register({ id: 'copy-a', place: 'copy', item: () => ({ label: 'Acme copy a', run: pressed('copy-a') }) });
  // What `register` refuses, each message kept in `window.acmeRefused`.
  for (const refused of [{ place: 'copy', item: () => null }, { id: 'Bad Id', place: 'copy', item: () => null }, { id: 'nowhere', place: 'elsewhere', item: () => null }, { id: 'copy-a', place: 'copy', item: () => null }]) {
    try {
      app.actions.register(refused);
    } catch (error) {
      window.acmeRefused = [...(window.acmeRefused ?? []), error.message];
    }
  }
  app.actions.register({
    id: 'no-reason',
    place: 'organise',
    item: () => (window.acmeNoReason ? { label: 'Acme no reason', unavailable: '', run: pressed('no-reason') } : window.acmeBadBefore === 'separator' ? { label: '', separator: true, before: 'finish' } : window.acmeBadBefore ? { label: 'Acme bad before', run: pressed('no-reason'), before: 'finish' } : null),
  });
  app.actions.register({
    id: 'leave',
    place: 'leave',
    item: () => {
      if (window.acmeThrow) throw new Error('acme leave broke');
      return { label: 'Acme leave', run: pressed('leave') };
    },
  });
  // What it offers a plugin recommending it.
  return { greet: () => 'hello from acme/actions' };
}
