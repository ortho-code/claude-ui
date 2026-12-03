import { registerReadings } from '../renderer/links/reading';
import { artifactReading } from './artifacts/window';
import { githubReading } from './github/window';

/** Give the window the readings of the kinds of link the app ships (`registerAppKinds` gives the kinds). */
export function registerAppReadings(): void {
  registerReadings([githubReading, artifactReading]);
}
