import type { PluginTesting } from '../../../packages/plugin-kit/src/testing/interface';
import { drawnAs } from './draw';
import { readPlugin } from './read';
import { runPlugin } from './run';

/** The app's side of the plugin kit's testing part, which the kit imports as `#app/testing`. */
export const testing: PluginTesting = { readPlugin, drawnAs, runPlugin };
