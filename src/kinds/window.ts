import { pluginReading } from '../renderer/links/plugin-reading';
import { registerReadings } from '../renderer/links/reading';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';

/** Give the window the readings of the plugins' kinds of link (`registerAppKinds` gives the kinds). */
export function registerAppReadings(plugins: readonly KindManifest[] = []): void {
  registerReadings(plugins.map(pluginReading));
}
