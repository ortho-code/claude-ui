import type { NeedsYouApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { ID_PATTERN } from '../../../shared/panels';
import { typeIsOn } from '../../../shared/status/needs-you';
import type { NeedsYou, PluginName } from '../../../shared/types';
import { store, withMember } from '../../state/app';
import { markNeedsYou, restoreNeedsYou, settleNeedsYouOf } from '../../state/needs-you';
import type { WindowPlace } from './windows';

/**
 * A PLUGIN'S OWN NEEDS-YOU REASONS (decision 0391): the types its manifest's `needsYou` declares without `of`, which only its window code marks, and settles with the plugin's full name as what settled them.
 * Marked by the app's own rules, so a new reason takes the session's read mark off, a finished session is never marked, and a type switched off marks nothing.
 */

/** Whether `full`, a type's full name, is one of the plugin's own that names no kind, and is on now. */
function marksNow(full: string): boolean {
  const { needsYouTypes } = store.get();
  const declared = needsYouTypes.types.find((type) => type.id === full);
  return declared?.of === null && typeIsOn(needsYouTypes, full);
}

/** Plugin `name`'s `app.needsYou`, in the main window alone, which holds the marks. */
export function pluginNeedsYouOf(name: string, place: WindowPlace): NeedsYouApi {
  const own = (type: string): PluginName => {
    if (place.self !== 'main') throw new Error(`${name} marks needs-you in a window of its own, which holds no marks.`);
    if (!ID_PATTERN.test(type)) throw new Error(`${name} names a needs-you type ${JSON.stringify(type)}, which is not lowercase letters, digits, hyphens and underscores.`);
    return `${name}/${type}`;
  };
  return {
    mark: (ids, type, at, options) => {
      const full = own(type);
      if (!marksNow(full)) return;
      const { finished, needsYou, acked } = store.get();
      const open = ids.filter((id) => !finished.has(id));
      const chosen = open.filter((id) => options?.ifNone !== true || (needsYou.get(id)?.length ?? 0) === 0);
      // One that needs you already is not marked again, but is news all the same: its read mark comes off, as a new reason's would.
      const already = open.filter((id) => !chosen.includes(id) && acked.has(id));
      if (already.length > 0) store.set({ acked: already.reduce((set, id) => withMember(set, id, false), acked) });
      markNeedsYou(chosen, [{ type: full, at }]);
    },
    settle: (ids, type) => settleNeedsYouOf(ids, own(type), name as PluginName),
    restore: (settled) => {
      own('restore');
      for (const [id, reasons] of Object.entries(settled)) restoreNeedsYou(id, reasons as readonly NeedsYou[]);
    },
  };
}
