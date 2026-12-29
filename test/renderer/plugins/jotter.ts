import type { SessionField } from '../../../src/shared/plugins/session-fields';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/fixture-plugins';

/** The jotter fixture plugin as main tells the window of it: window code alone, loaded as the window starts. */
export const JOTTER: PluginWindow = {
  name: 'acme/jotter',
  title: 'Jotter',
  requires: [],
  recommends: ['acme/actions'],
  unread: null,
  base: fixturePluginBase('acme/jotter'),
  window: { entry: 'window.js', styles: [], api: 1, start: true },
  opens: null,
  bundled: false,
  panelTypes: [],
  main: false,
  tokens: {},
  marks: ['jot', 'quiet', 'star', 'misplaced'],
};

/** Its button at a row's end on every session, its words Jot or Unjot, a press jotting `starred` or unjotting. */
export const JOTTER_STAR = '.acme--jotter--star-badge';

/** Its session field `acme/jotter/jot` over the `text` of its part, as main tells it with the parts. */
export const JOTTER_FIELDS: SessionField[] = [{ name: 'acme/jotter/jot', plugin: 'acme/jotter', kind: 'has', words: 'a jot', from: '/text', search: true, icon: 'book', pill: { words: 'Jotted', tooltip: 'Show only sessions with a jot' } }];
