import type { IconName } from '@ortho-code/claude-ui-plugin-kit';

/**
 * The icons a panel can wear on a rail, and a kind of link on its mark, by name.
 *
 * Drawn on the app's 16-unit grid with the ink centred on (8,8) and stroked in `currentColor`, like every other mark in the app, so they follow the theme and sit level with the controls beside them.
 * The set is fixed in this build: a type names its default, and an entry's `icon` picks another by name.
 * Icons of a person's own, from a file in the config folder, are a later addition that would sit beside these names.
 * Pure strings and shared, so main and the validator can check a name without a DOM.
 */

/** The eye: a panel's `eye` icon. */
const EYE_PATH ='<path d="M1.6 8S4 3.8 8 3.8 14.4 8 14.4 8 12 12.2 8 12.2 1.6 8 1.6 8z" /><circle cx="8" cy="8" r="2" />';

/**
 * A five-pointed star, drawn as a path rather than the ★/☆ glyphs: those resolve through system font fallback (DejaVu Sans under WSLg), whose outline star is a hairline that reads far fainter than its --muted colour should.
 * One drawing for the outline and the filled star, so the two states differ by ink, not by colour, at a weight the app sets rather than the font's.
 */
const STAR_PATH = 'M8 2.1 L9.41 6.06 L13.61 6.18 L10.28 8.74 L11.47 12.77 L8 10.4 L4.53 12.77 L5.72 8.74 L2.39 6.18 L6.59 6.06 Z';

export const ICONS = {
  sessions:
    '<circle cx="3" cy="4" r="0.9" fill="currentColor" stroke="none" /><circle cx="3" cy="8" r="0.9" fill="currentColor" stroke="none" /><circle cx="3" cy="12" r="0.9" fill="currentColor" stroke="none" /><path d="M6 4h7.5M6 8h7.5M6 12h7.5" />',
  claude: '<path d="M8 2v12M2.8 5l10.4 6M2.8 11l10.4-6" />',
  command: '<path d="M3 4.5l3.5 3.5L3 11.5M8.5 11.5H13" />',
  terminal: '<rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6" /><path d="M4.6 6.2l2 1.8-2 1.8M8.4 10h3" />',
  git: '<circle cx="5" cy="3.6" r="1.5" /><circle cx="5" cy="12.4" r="1.5" /><circle cx="11" cy="5.2" r="1.5" /><path d="M5 5.1v5.8M11 6.7c0 2.6-6 2.2-6 4.2" />',
  diff: '<path d="M5 2.6v5M2.5 5.1h5M8.5 12.4h5M12.6 2.6L3.4 13.4" />',
  file: '<path d="M3.8 1.8H9l3.2 3.2v9.2H3.8z" /><path d="M9 1.8V5h3.2" />',
  list: '<path d="M3 4h10M3 8h10M3 12h6.5" />',
  tree: '<path d="M2.5 3.5h6M4.5 3.5v8.5M4.5 8h3M4.5 12h3M9.5 8h4M9.5 12h4" />',
  check: '<path d="M3 8.6l3.2 3.2L13 4.8" />',
  eye: EYE_PATH,
  bug: '<rect x="5" y="5" width="6" height="8.2" rx="3" /><path d="M8 7.5v5M5 8.5H2.6M13.4 8.5H11M5.2 11.4l-2 1.4M10.8 11.4l2 1.4M6.2 5.2L4.8 3.4M9.8 5.2l1.4-1.8" />',
  book: '<path d="M2.4 3.6h4A1.6 1.6 0 0 1 8 5.2v8a1.6 1.6 0 0 0-1.6-1.6h-4zM13.6 3.6h-4A1.6 1.6 0 0 0 8 5.2v8a1.6 1.6 0 0 1 1.6-1.6h4z" />',
  clock: '<circle cx="8" cy="8" r="6" /><path d="M8 4.6V8l2.4 1.6" />',
  server: '<rect x="2.4" y="2.6" width="11.2" height="4.4" rx="1.2" /><rect x="2.4" y="9" width="11.2" height="4.4" rx="1.2" /><path d="M5 4.8h.01M5 11.2h.01" />',
  play: '<path d="M5 3.4l7 4.6-7 4.6z" />',
  search: '<circle cx="7" cy="7" r="4.4" /><path d="M10.4 10.4L14 14" />',
  /** A page with a heading band. */
  artifact: '<rect x="3" y="3" width="10" height="10" rx="1.5" /><path d="M3 6.5h10M6 9.5h4" />',
  /**
   * A pull request: the line it leaves from, and the change curving back into it with an arrowhead, the conventional mark; two strokes where the fork and the branch are one, so it stays apart from both.
   * Drawn over the same height as theirs, y 4 to 12, and centred on 8,8 as they are.
   */
  pr: '<path d="M4.5 4V12" /><path d="M11.5 12V8Q11.5 5.5 8.75 5.5" /><path d="M10.25 4L8.75 5.5L10.25 7" />',
  bell: '<path d="M4 11V7.2a4 4 0 0 1 8 0V11l1.2 1.4H2.8zM6.6 14.2h2.8" />',
  /** A page with two lines on it: a note you attached. */
  note: '<path d="M4 2.5h8v11H4z" /><path d="M6.25 6h3.5M6.25 8.75h3.5" />',
  /** A bookmark: a session set aside, to come back to, picked from a mock over a calendar, an hourglass, a come-back arrow and a snooze "z" (decided 2026-10-29); y 4 to 12 and centred on 8 as the row's marks are. */
  bookmark: '<path d="M5.5 4h5v8L8 10l-2.5 2z" />',
  star: `<path d="${STAR_PATH}" />`,
  /** The star filled: one of the outline's two states, such as a session pinned. */
  'star-filled': `<path d="${STAR_PATH}" fill="currentColor" />`,
  /** A dot with a line down and across to another: a session under a parent. */
  child: '<circle cx="4.5" cy="3.5" r="1.5" /><path d="M4.5 5v4.5q0 2 2 2h3" /><circle cx="11.5" cy="11.5" r="2" />',
  /** One page behind another: a copy, such as an older copy of a session's transcript. */
  copy: '<rect x="6" y="6" width="6" height="6" rx="0.8" /><path d="M4 10V4.8Q4 4 4.8 4H10" />',
  /** A tab, a window with a title bar: the mark of a session with one, a shape where running is a dot, so the two read as two questions rather than two intensities. */
  tab: '<rect x="2.6" y="3.4" width="10.8" height="9.2" rx="1.4" /><path d="M2.6 6.4h10.8" />',
  /** Not for a type: the mark of an entry that cannot run, so a broken panel stands out on a rail too. */
  alert: '<path d="M8 2.4L14.2 13H1.8z" /><path d="M8 6.6v3M8 11.4h.01" />',
} as const satisfies Record<IconName, string>;

export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export const isIconName = (value: unknown): value is IconName => typeof value === 'string' && Object.hasOwn(ICONS, value);
