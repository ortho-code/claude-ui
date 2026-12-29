/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that files sessions on shelves of its own, a grouping the list draws while the setting `grouping` names it: an item with a submenu in a session's menu and in the bar of selecting several, and items on a project heading's menu and a shelf's.
// A shelf is `{ id, name, project }` in its own data's `shelves`, and a session's shelf its part's `shelf`.
// A press records what it did in `window.acmeShelved`, as `[shelf, ...session ids]` or `[what, project]`; `window.acmeNoTidy` leaves its heading's Tidy shelves out.

/** The shelves offered while its own data holds none. */
const SHELVES = [
  { id: 'reviews', name: 'Reviews' },
  { id: 'later', name: 'Later' },
];

export function activate(app) {
  const did = (entry) => (window.acmeShelved = [...(window.acmeShelved ?? []), entry]);
  const shelve = (ids, shelf) => {
    did([shelf.name, ...ids]);
    for (const id of ids) void app.sessionData.keep(id, { shelf: shelf.id });
  };
  const shelvesIn = (project) => app.data.get()?.shelves?.filter((shelf) => shelf.project === project) ?? SHELVES;
  const shelfItems = (ids, project) => shelvesIn(project).map((shelf) => ({ label: shelf.name, run: () => shelve(ids, shelf) }));
  // A session started on a shelf, or going on from one on a shelf, is put on it, each heard in `window.acmeShelved` too.
  app.structure.onStartedInGroup((id, { grouping, group }) => {
    did(['started', id, grouping, group]);
    void app.sessionData.keep(id, { shelf: group });
  });
  app.sessions.onContinued((from, to) => {
    const shelf = app.sessionData.get(from)?.shelf;
    if (shelf !== undefined) void app.sessionData.keep(to, { shelf });
  });
  app.actions.register({
    id: 'shelve',
    place: 'organise',
    item: (session) => ({ label: 'Put on shelf', submenu: [...shelfItems([session.id], session.repoRoot), { label: 'Full', unavailable: 'That shelf is full', run: () => did(['Full', session.id]) }] }),
    several: (sessions) => ({ label: 'Put on shelf', submenu: shelfItems(sessions.map((s) => s.id), sessions[0]?.repoRoot) }),
  });
  app.actions.registerHeading({
    id: 'new-shelf',
    place: 'create',
    item: (heading) =>
      heading.kind !== 'project'
        ? null
        : {
            label: 'New shelf…',
            run: () => {
              did(['new', heading.project]);
              const shelves = app.data.get()?.shelves ?? [];
              void app.data.keep({ shelves: [{ id: `shelf-${shelves.length + 1}`, name: `Shelf ${shelves.length + 1}`, project: heading.project }, ...shelves] });
            },
          },
  });
  // On a shelf's heading, what the heading told it, recorded as `['heading', grouping, group]`.
  app.actions.registerHeading({ id: 'which', place: 'own', item: (heading) => (heading.kind === 'group' ? { label: 'Which shelf', run: () => did(['heading', heading.grouping, heading.group]) } : null) });
  app.actions.registerHeading({ id: 'tidy', place: 'own', item: (heading) => (window.acmeNoTidy ? null : { label: 'Tidy shelves', submenu: [{ label: 'Now', run: () => did(['tidy', heading.project]) }] }) });
  return null;
}
