// The helpers a plugin's window code can count on, bundled into it: the holder of the API `activate` was handed, the typed calls to its main code, and a store.
// They hold no state of the app's: whatever of it a plugin reads comes through `app` (`@ortho-code/claude-ui-plugin-kit/app` gives its types).
export { apiHolder } from './api-holder.js';
export { callsTo, eventsFrom, type Named } from '../../main-code.js';
export { createStore, type Equality, type Stamp, type Store } from './store.js';
