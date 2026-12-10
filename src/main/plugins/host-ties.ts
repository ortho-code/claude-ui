import type { HostApi } from '../../shared/plugins/main-protocol';
import { keepBasesFrom } from '../diff/bases';
import { logElsewhere } from '../logs/log';

/** Tie the app's own code a plugin's main code bundles to its host: the app's log said through the host's, and the bases kept for each project read from the app through it. */
export function tieToHost(host: HostApi): void {
  logElsewhere((level, area, message) => host.log(level, `${area}: ${message}`));
  keepBasesFrom((repoRoot) => host.bases.kept(repoRoot));
}
