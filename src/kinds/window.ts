import { pluginReading } from '../renderer/links/plugin-reading';
import { registerReadings } from '../renderer/links/reading';
import type { KindManifest } from '../shared/plugins/contract';
import { artifactReading } from './artifacts/window';
import { githubReading } from './github/window';

/** Give the window the readings of the kinds of link the app ships, then the plugins' (`registerAppKinds` gives the kinds). */
export function registerAppReadings(plugins: readonly KindManifest[] = []): void {
  registerReadings([githubReading, artifactReading, ...plugins.map(pluginReading)]);
}
