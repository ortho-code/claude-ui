import type { LookDatePicker, LookKit, LookSortable, NudgeStatus } from '@ortho-code/claude-ui-plugin-kit/app';
import { listCard, setFolded } from '../../ui/card';
import { drawCollapseAll } from '../../ui/collapse-all';
import { copyPathItems } from '../../ui/copy-path';
import { element } from '../../ui/dom';
import { flash } from '../../ui/flash';
import { Keyed, placeChildren, setMarkup } from '../../ui/keyed';
import { kebabButton, openMenu } from '../../ui/menu';
import { menuCaret } from '../../ui/menu-caret';
import { listen, runModal } from '../../ui/modal';
import { mutedText } from '../../ui/muted';
import { installSplitResizer } from '../../ui/resizer';
import { chevronIcon, closeIcon, COPY_ICON, layersIcon, outsideIcon, PIN_ICON, PINNED_ICON, RETURN_ICON, strokeIcon, WORKTREE_ICON } from '../../ui/svg';
import { relativeTime } from '../../ui/time-words';
import { momentInLanguage } from '../../ui/locale';
import { showMoment } from '../../ui/moments';
import { routeLinks } from '../../window/external-links';
import { copyText, showToast } from '../../ui/toast';
import { promptText } from '../../dialogs/dialogs';
import { calendar } from '../../dialogs/calendar';
import { setTooltip } from '../../ui/tooltip';
import { unavailable } from '../../ui/unavailable';
import { wordButton } from '../../ui/word-button';
import { actionButton, tabsHeader } from '../headers';
import { HeaderTabs } from '../tabs';
import { viewButton } from '../view-switch';
import { drawTabMarks, tabMarks, type TabMarks } from '../tab-marks';
import { store } from '../../state/app';
import { runWith, sessionById } from '../../state/views';
import { ackOnClick, applyStatus, badgeClass } from '../../status/status-dot';
import { notLeftMark } from '../../status/not-left';
import { markProjectGone } from '../../status/project-gone';
import { buildTab, drawTab, dropSortable, sortableTabs } from '../../ui/tab';
import { drawFoldChevron, foldChevron, offerRowFold } from '../../ui/fold-chevron';
import type Sortable from 'sortablejs';

/** A calendar of the app's, as the session list's date filter draws it, inline in `el`, telling `onPick` the day picked, null for none. */
function datePicker(el: HTMLElement, onPick: (day: Date | null) => void): LookDatePicker {
  const picker = calendar(el, { onSelect: ({ date }) => onPick(date instanceof Date ? date : null) });
  return {
    reset: (earliest) => {
      picker.clear({ silent: true });
      picker.update({ minDate: earliest });
      picker.setViewDate(earliest);
    },
  };
}

/** The marks each slot a plugin handed `look.sessionMarks` holds, built in it at its first draw. */
const slotMarks = new WeakMap<HTMLElement, TabMarks>();

export const look: LookKit = {
  element,
  placeChildren,
  setMarkup,
  Keyed,
  openMenu,
  kebabButton,
  menuCaret,
  setTooltip,
  flash,
  mutedText,
  unavailable,
  wordButton,
  listCard,
  setFolded,
  drawCollapseAll,
  runModal,
  listen,
  copyPathItems,
  copyText,
  toast: (text, actions = []) => showToast(text, false, actions),
  promptText: ({ title, line = '', value = '', ok = 'Save', multiline = false }) => promptText(title, line, value, ok, undefined, multiline),
  datePicker,
  installSplitResizer,
  actionButton,
  tabsHeader,
  HeaderTabs,
  viewButton,
  relativeTime: (iso) => relativeTime(iso),
  momentInLanguage,
  showMoment: (el, moment, later) => showMoment(el, moment, later),
  routeLinks,
  pill: () => {
    const button = element('button', 'pill');
    button.type = 'button';
    return button;
  },
  sessionDot: (el, id) => {
    ackOnClick(el, id);
    return (shown) => applyStatus(el, shown, store.get());
  },
  sessionMarks: (slot, id) => {
    const session = sessionById(id);
    if (!session) {
      placeChildren(slot, []);
      return false;
    }
    let marks = slotMarks.get(slot);
    if (!marks) {
      // Laid out as a tab's cluster of marks is.
      slot.classList.add('tab-marks');
      marks = tabMarks(slot);
      slotMarks.set(slot, marks);
    }
    return drawTabMarks(marks, session, runWith(id), store.get());
  },
  tabBar: {
    sessionTab: buildTab,
    drawSessionTab: drawTab,
    sortableTabs: (row, on) => sortableTabs(row, { start: () => on.start(), end: (event) => on.end({ item: event.item, to: event.to }) }) as unknown as LookSortable,
    dropSortable: (sortable) => dropSortable(sortable as unknown as Sortable),
    foldChevron,
    drawFoldChevron,
    offerRowFold,
    markProjectGone: (root, gone, name, mark, size, tip) => markProjectGone(root, gone, name, mark, size, tip),
    nudgeClass: (nudge) => badgeClass(nudge as NudgeStatus),
    notLeftMark,
  },
  icons: { chevron: chevronIcon, close: closeIcon, outside: outsideIcon, layers: layersIcon, return: RETURN_ICON, worktree: WORKTREE_ICON, stroke: (size, path) => strokeIcon(size, path), star: PIN_ICON, starFilled: PINNED_ICON, copy: COPY_ICON },
};
