import type { PluginWindow } from '../../../src/shared/plugins/window';
import type { SessionNesting } from '../../../src/shared/plugins/nestings';
import { standInPluginBase } from '../support/fixture-plugins';

/** The kit's stand-in plugin with a nesting, as main tells the window of it: window code alone, loaded as the window starts, widening a finish and an unfinish by a thread's sessions. */
export const THREADS: PluginWindow = { name: 'acme/threads', title: 'Threads', requires: [], recommends: [], unread: null, base: standInPluginBase('acme/threads'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

/** The threads fixture's nesting as main tells the window of it with the parts: a head's part says `head`, a session in a thread names its head in `in`. */
export const THREAD_NESTING: SessionNesting = { name: 'acme/threads/thread', plugin: 'acme/threads', words: "a thread of acme's", head: '/head', under: '/in', headName: 'Thread' };
