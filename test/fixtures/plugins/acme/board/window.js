/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code only, loaded as the window starts, that a check drives as a board of sessions would: the API it was given is `window.acmeBoard`, and each change of a session's links it hears adds one to `window.acmeLinksHeard`.

export function activate(app) {
  window.acmeBoard = app;
  app.sessions.watch(['links'], () => (window.acmeLinksHeard = (window.acmeLinksHeard ?? 0) + 1));
  return null;
}
