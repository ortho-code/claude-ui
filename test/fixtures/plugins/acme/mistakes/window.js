/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that gives the app what it refuses or leaves out: heading items `registerHeading` refuses, each message kept in `window.acmeRefusedHeadings`, and the one mistake `window.acmeMistake` names, an item of a session's menu or a finish rule that throws.

export function activate(app) {
  // The second `tidy` is refused for the first.
  app.actions.registerHeading({ id: 'tidy', place: 'own', item: () => null });
  for (const refused of [{ id: 'Bad Id', place: 'own', item: () => null }, { id: 'nowhere', place: 'elsewhere', item: () => null }, { id: 'tidy', place: 'own', item: () => null }]) {
    try {
      app.actions.registerHeading(refused);
    } catch (error) {
      window.acmeRefusedHeadings = [...(window.acmeRefusedHeadings ?? []), error.message];
    }
  }
  app.actions.register({ id: 'both', place: 'organise', item: () => (window.acmeMistake === 'both' ? { label: 'Both', run: () => {}, submenu: [] } : null) });
  app.actions.register({ id: 'neither', place: 'organise', item: () => (window.acmeMistake === 'neither' ? { label: 'Neither' } : null) });
  app.actions.register({ id: 'not-a-list', place: 'organise', item: () => (window.acmeMistake === 'not-a-list' ? { label: 'Not a list', submenu: null } : null) });
  app.actions.register({ id: 'not-an-item', place: 'organise', item: () => (window.acmeMistake === 'not-an-item' ? { label: 'Not an item', submenu: [null] } : null) });
  app.actions.register({ id: 'unavailable', place: 'organise', item: () => (window.acmeMistake === 'unavailable' ? { label: 'Unavailable', unavailable: 'Not now' } : null) });
  app.actions.register({ id: 'nested', place: 'organise', item: () => (window.acmeMistake === 'nested' ? { label: 'Nested', submenu: [{ label: 'Inner', submenu: [{ label: 'Deep', run: () => {} }] }] } : null) });
  app.sessions.widenFinish(() => {
    if (window.acmeMistake === 'finish') throw new Error('no finish today');
    return null;
  });
  return null;
}
