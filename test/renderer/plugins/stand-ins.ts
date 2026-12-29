import { arranged, type Arrangement } from '../support/arranged';
import type { BridgeFixture } from '../support/fixture';
import { SHELF_GROUPING, SHELVES } from './shelves';
import { THREAD_NESTING, THREADS } from './threads';

type Given = Pick<BridgeFixture, 'pluginWindows' | 'pluginData' | 'sessionData' | 'groupings' | 'nestings' | 'settings'>;

/**
 * An arrangement with the kit's stand-in plugins it is kept by in use, for a check of what the app does with groups and nested sessions, whichever plugin declares them.
 * `beside` is what else the check gives plugins: further plugins' windows and their parts.
 */
export function onStandIns(arrangement: Arrangement, beside: Partial<Pick<Given, 'pluginWindows' | 'sessionData'>> = {}): Given {
  const kept = arranged(arrangement);
  const [shelved, nested] = [arrangement.shelves !== undefined, arrangement.heads !== undefined];
  return {
    ...kept,
    sessionData: { ...kept.sessionData, ...beside.sessionData },
    pluginWindows: [...(shelved ? [SHELVES] : []), ...(nested ? [THREADS] : []), ...(beside.pluginWindows ?? [])],
    groupings: shelved ? [SHELF_GROUPING] : [],
    nestings: nested ? [THREAD_NESTING] : [],
  };
}
