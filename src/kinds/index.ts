import { registerKinds } from '../shared/links/registry';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import { pluginKind } from '../shared/plugins/kinds';

/** Give every process the plugins' kinds of link, in their order, which is the order the query's help lists them. */
export function registerAppKinds(plugins: readonly KindManifest[] = []): void {
  registerKinds(plugins.map(pluginKind));
}
