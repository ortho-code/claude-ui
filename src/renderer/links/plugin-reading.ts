import { fileOfLink, type Link } from '../../shared/links/link';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import { cssName } from '../../shared/plugins/full-names';
import { NOTHING_KNOWN, type KnownOfKind } from '../../shared/plugins/known';
import { FALLBACK_ICON } from '../../shared/plugins/manifest-fields';
import { ICONS, isIconName } from '../../shared/helpers/icons';
import type { SessionSummary } from '../../shared/types';
import { momentInLanguage } from '../ui/locale';
import { strokeIcon } from '../ui/svg';
import type { LinkReading, ReadingView } from './reading';
import { detailLines, inkClasses, markOf, standingOf, type Verdict } from './standing';

/** The marks' icon size, as the app's own link marks draw theirs. */
const MARK_ICON_SIZE = 11;

/** An icon of the app's set, by name, as a plugin's mark and pill draw it, or at `size` for one drawn as a button; `FALLBACK_ICON` for a name this build does not have. */
export const pluginIcon = (name: string, size = MARK_ICON_SIZE): string => strokeIcon(size, ICONS[isIconName(name) ? name : FALLBACK_ICON]);

/** A link quieter where the file it opens, or shows its page from, was gone when the list was last read, as the plugin's own `muted` makes it. */
function withGone(link: Link, gone: readonly string[]): Link {
  const file = fileOfLink(link.opens);
  return !link.muted && file !== null && gone.includes(file) ? { ...link, muted: true } : link;
}

/** The window's reading of a kind that has a standing: the ink of its mark and of each link's dot, the lines under each link, and why a section reading it cannot answer. */
function withStanding(kind: KindManifest, base: LinkReading): LinkReading {
  const standing = standingOf(kind);
  const knownOf = (view: ReadingView): KnownOfKind => view.pluginLinks.known.get(kind.id) ?? NOTHING_KNOWN;
  const verdict = (session: SessionSummary, link: Link, view: ReadingView): Verdict => standing.verdict(session, link, knownOf(view), view.needsYouTypes);
  return {
    ...base,
    read: (session, view, drawn = false) => {
      const links = base.read(session, view);
      if (!drawn) return links;
      return links.map((link) => {
        const lines = knownOf(view).known(link.key)?.details;
        return lines === undefined ? link : { ...link, details: detailLines(lines, verdict(session, link, view), momentInLanguage) };
      });
    },
    // Said on the section rather than leaving it empty as if nothing held (docs/principles.md, Failures show).
    cannotAnswer: (offered, view) => {
      const problem = view.pluginLinks.problems.get(kind.id);
      return problem !== undefined && offered.some((session) => base.read(session, view).length > 0) ? problem : null;
    },
    drawing: {
      ...base.drawing,
      className: `${base.drawing.className} link-ink`,
      rollUp: (session, view) => {
        const problem = view.pluginLinks.problems.get(kind.id);
        if (problem !== undefined) return { classes: inkClasses({ tone: 'normal', look: null }), says: `no status: ${problem}` };
        const mark = markOf(base.read(session, view).map((link) => verdict(session, link, view)));
        return { classes: inkClasses(mark), says: mark.says };
      },
      // A link nothing is known of yet has the hollow dot of one thing with nothing to report (base.css's `.nudge.single`).
      dot: (link, view, session) => {
        const each = verdict(session, link, view);
        return each.words === null ? 'nudge single' : ['nudge', 'link-dot', 'link-ink', ...inkClasses(each)].join(' ');
      },
    },
  };
}

/** A plugin's kind of link as the window reads and draws it, from its manifest: its links from the store (plugin-index.ts), a mark counting them, and where the kind has a standing, its links' ink. */
export function pluginReading(kind: KindManifest): LinkReading {
  const base: LinkReading = {
    kind: kind.id,
    read: (session, view) => (view.pluginLinks.byKind.get(kind.id)?.get(session.id) ?? []).map((link) => withGone(link, session.goneFiles)),
    facts: (view) => view.pluginLinks.known.get(kind.id) ?? NOTHING_KNOWN,
    drawing: {
      className: `${cssName(kind.id)}-badge`,
      icon: pluginIcon(kind.icon),
      one: kind.one,
      many: kind.many,
      how: kind.how,
      menu: kind.menu,
      ...(kind.pill === null ? {} : { pill: kind.pill }),
      inTooltip: kind.inTooltip,
    },
  };
  return kind.standing.length === 0 ? base : withStanding(kind, base);
}
