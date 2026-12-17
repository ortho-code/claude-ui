/* global window -- a plugin's window code runs in the window, where it is given */
// A plugin with window code whose `activate` waits until a check calls `window.quietGo`, and which listens to its windows only once a check calls `window.quietListen`, after which what it hears is in `window.quietHeard`.

export async function activate(app) {
  window.quietListen = () => app.windows.on((message, from) => (window.quietHeard = [...(window.quietHeard ?? []), `${from}: ${message}`]));
  await new Promise((resolve) => (window.quietGo = resolve));
  return null;
}
