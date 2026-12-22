import type { SessionSummary } from '../../shared/types';
import { entityKey, worktreeMarkState } from '../rules/sessions';
import type { SessionRun, View } from '../state/app';
import { shownNesting } from '../state/structure';
import { clockOf } from '../status/clock';
import { parentMark, showParent } from '../status/parent-mark';
import { scheduledMark, showScheduled } from '../status/scheduled-mark';
import { placeChildren } from '../ui/keyed';
import { SIBLING_ICON, WORKTREE_ICON } from '../ui/svg';
import { setTooltip } from '../ui/tooltip';
import { marksSlot, showMarks, type MarksSlot } from './plugins/marks-drawn';

/** The marks a session's tab carries, in one tight cluster that leads its label: built once per tab, each draw writing which show. */
export interface TabMarks {
  el: HTMLElement;
  sibling: HTMLElement;
  worktree: HTMLElement;
  clock: HTMLElement;
  parent: HTMLElement;
  /** The plugins' marks, after the tab's own (`showMarks`). */
  plugins: MarksSlot;
}

/** A tab's marks, built in `el`, the cluster they are placed in. */
export function tabMarks(el: HTMLElement): TabMarks {
  const sibling = document.createElement('span');
  sibling.className = 'tab-sibling';
  sibling.innerHTML = SIBLING_ICON;
  const worktree = document.createElement('span');
  worktree.innerHTML = WORKTREE_ICON;
  return { el, sibling, worktree, clock: scheduledMark('tab-scheduled'), parent: parentMark('tab-parent'), plugins: marksSlot('tab-plugin-marks') };
}

/**
 * Draw the marks of `session`'s tab as they are now, each by the rule its row's mark follows, so tab and row always agree: its siblings (`isSibling`), its worktree (`worktreeMarkState`), what claude has scheduled or `run` kept from a stopped claude (`clockOf`), the hub of a head of the nesting drawn (`showParent`), and the plugins' marks.
 * Answers whether any shows, since an empty cluster would still take a gap and move the label.
 */
export function drawTabMarks(marks: TabMarks, session: SessionSummary, run: SessionRun | undefined, view: View<'scheduledTasks' | 'pluginNestings' | 'pluginSessionData' | 'settings'>): boolean {
  if (session.isSibling) {
    const count = session.siblingIds.length;
    setTooltip(marks.sibling, `Has ${count} ${count === 1 ? 'sibling' : 'siblings'} in its session family`);
  }
  const worktree = worktreeMarkState(session);
  marks.worktree.className = worktree?.muted ? 'tab-worktree worktree-mark muted' : 'tab-worktree worktree-mark';
  setTooltip(marks.worktree, worktree?.tooltip);
  const scheduled = showScheduled(marks.clock, clockOf(view.scheduledTasks.get(session.id), run));
  const parentShown = showParent(marks.parent, entityKey(session), shownNesting(view));
  const pluginShown = showMarks(marks.plugins, session.id, 'tab');
  const shown = [...(session.isSibling ? [marks.sibling] : []), ...(worktree ? [marks.worktree] : []), ...(scheduled ? [marks.clock] : []), ...(parentShown ? [marks.parent] : []), ...(pluginShown ? [marks.plugins.el] : [])];
  placeChildren(marks.el, shown);
  return shown.length > 0;
}
