import type { DrawerApi, DrawerEntry } from '@ortho-code/claude-ui-plugin-kit/app';
import type { Asks } from '../contract';
import { guarded } from './guard';
import { hold } from './registry';

/** The terminal area's drawer as a plugin's API reaches it, and bringing the terminal area into view. */
type DrawerArea = Pick<Asks, 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton'> & { bringIntoView(): void };

/** The drawer over the terminal area as plugin `name` holds its elements there, `app.drawer`: each entry's callbacks guarded, and each element released as the plugin goes. */
export function drawerOf(name: string, area: DrawerArea): DrawerApi {
  return {
    hold: (el, entry) => {
      const guardedEntry: DrawerEntry = {
        icon: entry.icon,
        label: entry.label,
        count: () => guarded(name, 'its drawer entry', () => entry.count()) ?? null,
        ...(entry.listed ? { listed: () => guarded(name, 'its drawer entry', () => entry.listed?.() ?? true) ?? false } : {}),
        open: () => {
          guarded(name, 'its drawer entry', () => entry.open());
        },
        close: (taken: boolean) => {
          guarded(name, 'its drawer entry', () => entry.close(taken));
        },
      };
      area.holdInDrawer(el, guardedEntry);
      return hold(name, () => area.releaseFromDrawer(el));
    },
    show: (el) => area.showInDrawer(el),
    hide: (el) => area.hideFromDrawer(el),
    fullScreenButton: () => area.drawerFullScreenButton(),
    bringIntoView: () => area.bringIntoView(),
  };
}
