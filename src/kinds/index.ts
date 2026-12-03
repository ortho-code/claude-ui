import { registerKinds } from '../shared/links/registry';
import type { KindManifest } from '../shared/plugins/contract';
import { pluginKind } from '../shared/plugins/kinds';
import { artifacts } from './artifacts/kind';
import { github } from './github/kind';

/** Give every process the kinds of link the app ships, then the plugins' in their order, which is the order the query's help lists them. */
export function registerAppKinds(plugins: readonly KindManifest[] = []): void {
  registerKinds([github, artifacts, ...plugins.map(pluginKind)]);
}
