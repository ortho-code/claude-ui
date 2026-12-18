/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that keeps a jot beside a session in what the app keeps for it, and shows it in an item of the session's menu.
// Each change its watch hears adds one to `window.acmeHeard`; what `keep` refuses is kept in `window.acmeRefused`; the part of the session `window.acmeAskAtStart` names, as `activate` read it, is `window.acmeAtStart`.

export function activate(app) {
  if (window.acmeAskAtStart) window.acmeAtStart = app.sessionData.get(window.acmeAskAtStart) ?? null;
  app.sessionData.watch(() => (window.acmeHeard = (window.acmeHeard ?? 0) + 1));
  app.actions.register({
    id: 'jot',
    place: 'organise',
    item: (session) => {
      const jot = app.sessionData.get(session.id);
      return jot === undefined ? { label: 'Jot', run: () => void app.sessionData.keep(session.id, { text: 'jotted' }) } : { label: `Unjot ${jot.text}`, run: () => void app.sessionData.keep(session.id, null) };
    },
  });
  app.actions.register({
    id: 'jot-badly',
    place: 'organise',
    item: (session) => ({
      label: 'Jot badly',
      run: () => {
        try {
          void app.sessionData.keep(session.id, () => 'a function');
        } catch (error) {
          window.acmeRefused = [...(window.acmeRefused ?? []), error.message];
        }
      },
    }),
  });
  return null;
}
