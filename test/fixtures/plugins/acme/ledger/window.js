/* global window -- a plugin's window code runs in the window, where it is given */
// The ledger's window code: a check calls its main code through `window.acmeLedger`.

export function activate(app) {
  window.acmeLedger = app.main;
  return null;
}
