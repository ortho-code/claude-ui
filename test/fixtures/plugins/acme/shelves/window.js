/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that files sessions on shelves of its own: an item with a submenu in a session's menu and in the bar of selecting several, and items on a project heading's menu.
// A press records what it did in `window.acmeShelved`, as `[shelf, ...session ids]` or `[what, project]`; `window.acmeNoTidy` leaves its heading's Tidy shelves out.

const SHELVES = ['Reviews', 'Later'];

export function activate(app) {
  const did = (entry) => (window.acmeShelved = [...(window.acmeShelved ?? []), entry]);
  const shelfItems = (ids) => SHELVES.map((shelf) => ({ label: shelf, run: () => did([shelf, ...ids]) }));
  app.actions.register({
    id: 'shelve',
    place: 'organise',
    item: (session) => ({ label: 'Put on shelf', submenu: [...shelfItems([session.id]), { label: 'Full', unavailable: 'That shelf is full', run: () => did(['Full', session.id]) }] }),
    several: (sessions) => ({ label: 'Put on shelf', submenu: shelfItems(sessions.map((s) => s.id)) }),
  });
  app.actions.registerHeading({ id: 'new-shelf', place: 'create', item: (heading) => ({ label: 'New shelf…', run: () => did(['new', heading.project]) }) });
  app.actions.registerHeading({ id: 'tidy', place: 'own', item: (heading) => (window.acmeNoTidy ? null : { label: 'Tidy shelves', submenu: [{ label: 'Now', run: () => did(['tidy', heading.project]) }] }) });
  // What `registerHeading` refuses, and items a menu leaves out as mistakes, each message kept in `window.acmeShelvesRefused`.
  for (const refused of [{ id: 'Bad Id', place: 'own', item: () => null }, { id: 'nowhere', place: 'elsewhere', item: () => null }, { id: 'tidy', place: 'own', item: () => null }]) {
    try {
      app.actions.registerHeading(refused);
    } catch (error) {
      window.acmeShelvesRefused = [...(window.acmeShelvesRefused ?? []), error.message];
    }
  }
  app.actions.register({ id: 'both', place: 'organise', item: () => (window.acmeShelvesBroken === 'both' ? { label: 'Both', run: () => {}, submenu: [] } : null) });
  app.actions.register({ id: 'neither', place: 'organise', item: () => (window.acmeShelvesBroken === 'neither' ? { label: 'Neither' } : null) });
  app.actions.register({ id: 'not-a-list', place: 'organise', item: () => (window.acmeShelvesBroken === 'not-a-list' ? { label: 'Not a list', submenu: null } : null) });
  app.actions.register({ id: 'not-an-item', place: 'organise', item: () => (window.acmeShelvesBroken === 'not-an-item' ? { label: 'Not an item', submenu: [null] } : null) });
  app.actions.register({ id: 'unavailable', place: 'organise', item: () => (window.acmeShelvesBroken === 'unavailable' ? { label: 'Unavailable', unavailable: 'Not now' } : null) });
  app.actions.register({ id: 'nested', place: 'organise', item: () => (window.acmeShelvesBroken === 'nested' ? { label: 'Nested', submenu: [{ label: 'Inner', submenu: [{ label: 'Deep', run: () => {} }] }] } : null) });
}
