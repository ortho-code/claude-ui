import type { MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import type { Link } from '../../../../shared/links/link';
import type { SessionSummary } from '../../../../shared/types';
import { linkReadings, type LinkReading, type ReadingView } from '../../../links/reading';
import type { NamedItem } from '../../../rules/session-actions';
import { store } from '../../../state/app';
import { open } from '../../plugins/openers';
import { openMenu } from '../../../ui/menu';
import { outsideIcon } from '../../../ui/svg';
import { setTooltip } from '../../../ui/tooltip';
import { menuBadge } from './menu-badge';

/**
 * WHAT A SESSION TOUCHES, as its row and its menus show it, one way for every kind of link (`LinkReading`): a mark per kind counting its links, a list of them on a press of the mark, the same list under an item of the session's menu, and each link opening where it opens.
 * Which kinds there are, and how each is named and inked, is the kinds' own (src/kinds/); nothing here names one.
 */

/** A kind's mark on one row: the mark, its count, and the ink classes its last roll-up put on it, taken off before the next. */
export interface LinkMark {
  reading: LinkReading;
  badge: HTMLElement;
  count: HTMLElement;
  inked: readonly string[];
}

/** A session's links of one kind, as the store says of them now, each with what a list says of it where `drawn`. */
const linksOf = (reading: LinkReading, session: SessionSummary, view: ReadingView = store.get(), drawn = true): Link[] => reading.read(session, view, drawn);

/** Open a link of session `session` where it opens: in the Editor, among the files of the tab on show and kept rather than a preview, since a press in a menu is a choice, a file as any path named is opened, for the link's own session and at its line where the link gives one; or its page in the browser. */
function openLink(link: Link, session: string): void {
  const { opens } = link;
  if ('file' in opens) open({ kind: 'file', path: opens.file, keep: true, spot: opens.line === null ? null : { line: opens.line }, session });
  else if (opens.page) open(opens.page);
  else open({ kind: 'url', url: opens.url });
}

/** The page a link opens in the Editor, which its item also offers to open in the browser; null for any other link. */
const pageInEditor = (link: Link): string | null => ('url' in link.opens && link.opens.page ? link.opens.url : null);

/** A kind's links as a list names them: each by its label, with what its kind says of it under it and its dot, quieter where it says so, and a link that opens in the Editor with the browser at its end. */
function itemsOf(reading: LinkReading, session: SessionSummary, links: readonly Link[], view: ReadingView = store.get()): MenuItem[] {
  const { drawing } = reading;
  return links.map((link) => {
    const page = pageInEditor(link);
    return {
      label: link.label,
      ...(link.details.length > 0 ? { detail: link.details.join(' · ') } : {}),
      ...(drawing.dot ? { dot: drawing.dot(link, view, session) } : {}),
      ...(link.muted ? { muted: true } : {}),
      onSelect: () => openLink(link, session.id),
      ...(page === null ? {} : { trail: { icon: outsideIcon(14), label: 'Open in browser', onSelect: () => window.claudeUi.openExternal(page) } }),
    };
  });
}

/** An item of the session's menu per kind it has links of, "PRs (2)", listing them, in the order the kinds were given, each named by its kind's id. */
export function linkMenuItems(session: SessionSummary): NamedItem[] {
  return linkReadings().flatMap((reading) => {
    const links = linksOf(reading, session);
    return links.length === 0 ? [] : [{ name: reading.kind, item: { label: `${reading.drawing.menu} (${links.length})`, submenu: itemsOf(reading, session, links) } }];
  });
}

/** A mark per kind for a row, in the order the kinds were given, each listing the links of the session `sessionOf` names when pressed. */
export function linkMarks(sessionOf: () => SessionSummary | null): LinkMark[] {
  return linkReadings().map((reading) => {
    const { badge, count } = menuBadge(reading.drawing.className, reading.drawing.icon, (anchor) => {
      const session = sessionOf();
      const links = session === null ? [] : linksOf(reading, session);
      // The mark can briefly outlive its links (a listing between draws); nothing to list then.
      if (session !== null && links.length > 0) openMenu(anchor, itemsOf(reading, session, links));
    });
    return { reading, badge, count, inked: [] };
  });
}

/** A row's marks for the kinds there are now: `marks` where they are still the kinds' marks, else new ones, since a plugin's kinds can come and go while the row stays. */
export function marksForKinds(marks: readonly LinkMark[], sessionOf: () => SessionSummary | null): readonly LinkMark[] {
  const readings = linkReadings();
  return marks.length === readings.length && marks.every((mark, at) => mark.reading === readings[at]) ? marks : linkMarks(sessionOf);
}

/** Show a kind's mark for `session`: hidden without links, else their count, the ink its kind rolls them up to, and a tooltip counting them and saying what set the ink. */
export function showLinkMark(mark: LinkMark, session: SessionSummary, view: ReadingView): void {
  const { reading, badge, count } = mark;
  // The mark counts them and lists them only on a press, so it reads them as a query does.
  const links = linksOf(reading, session, view, false);
  badge.hidden = links.length === 0;
  if (links.length === 0) return;
  const { drawing } = reading;
  const { one, many, how } = drawing;
  const rolled = drawing.rollUp?.(session, view) ?? { classes: [], says: null };
  badge.classList.remove(...mark.inked);
  badge.classList.add(...rolled.classes);
  mark.inked = rolled.classes;
  count.textContent = String(links.length);
  const tooltip = `${links.length === 1 ? `1 ${one}` : `${links.length} ${many}`} ${how}${rolled.says ? ` — ${rolled.says}` : ''} — click to list them`;
  setTooltip(badge, tooltip);
  badge.setAttribute('aria-label', tooltip);
}

/** What a row's tooltip says of a session's links, a line each, of the kinds that name them there: its label, and what its kind says of it after a dash. */
export function linkTooltipLines(session: SessionSummary, view: ReadingView): string[] {
  return linkReadings()
    .filter((reading) => reading.drawing.inTooltip)
    .flatMap((reading) => linksOf(reading, session, view).map(({ label, details }) => (details.length > 0 ? `${label} — ${details.join(' · ')}` : label)));
}
