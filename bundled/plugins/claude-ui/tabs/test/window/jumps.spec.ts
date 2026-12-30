import type { Locator } from '@playwright/test';
import type { PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { HOME, PROJECT, arranged, defaultUi, expect, group, groupHeading, project, projectHeading, row, session, shelvesPlugin, tabBarGroup, tabBarProject, tabLabel, test } from '@ortho-code/claude-ui-plugin-kit/window/experimental';

// A tab-bar label is a jump: a project's to its heading, a group's to the group's heading, unfolding on the way, and both flash where they land (4182dd9, e646936).
const TARGET = `${HOME}/projects/target`;
// Enough rows above the target that its heading starts out of sight, so a jump that does not scroll is caught.
const filler = Array.from({ length: 40 }, (_, i) => session({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, title: `Filler ${i}` }));
const loose = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Loose in target', cwd: TARGET, repoRoot: TARGET });
const grouped = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Grouped in target', cwd: TARGET, repoRoot: TARGET });
const fixture = {
  sessions: [...filler, loose, grouped],
  projectOrder: [PROJECT, TARGET],
  activeProject: null,
  openSessions: [loose.id, grouped.id],
  ...arranged({ shelves: [{ id: 'g-work', name: 'Work', project: TARGET }], on: { [grouped.id]: 'g-work' } }),
};
/** The kit's stand-in with a grouping, whose shelves are the bar's groups. */
let plugins: PluginRead[];
test.beforeAll(async () => {
  plugins = [await shelvesPlugin()];
});

interface Flash {
  flashed: boolean;
  /** The flash's last frame, held there: a jump's wash fades into the element's own background rather than ending on another colour and snapping to its own. */
  end: string;
  own: string;
}

/**
 * Press `label` and read what its jump flashed — the heading of the section named `name`, a project's or a group's — in ONE step in the page.
 * The jump is synchronous, and the flash takes its class off by a timer after 900 ms, so reading it in steps of their own raced that timer on a loaded machine (seen as "no flash running"); nothing can run between a click and a read made in one go.
 */
const jumpAndRead = (label: Locator, kind: 'project' | 'group', name: string): Promise<Flash | 'no heading' | 'no flash running'> =>
  label.evaluate(
    (el, { kind, name }) => {
      (el as HTMLElement).click();
      const selector = kind === 'project' ? '.project > .section-heading' : '.group > .section-heading';
      const heading = [...document.querySelectorAll<HTMLElement>(selector)].find((each) => each.querySelector('.label')?.textContent === name);
      if (!heading) return 'no heading';
      const flashed = heading.classList.contains('flash');
      // A group's heading is a bar whose fill is its ::before, so the flash that shows is the one running there.
      const pseudo = kind === 'group' ? '::before' : null;
      const animation = heading.getAnimations({ subtree: true }).find((a) => (a as CSSAnimation).animationName === 'jump-flash' && ((a.effect as KeyframeEffect).pseudoElement ?? null) === pseudo);
      if (!animation) return 'no flash running';
      animation.pause();
      animation.currentTime = 899;
      const end = getComputedStyle(heading, pseudo).backgroundColor;
      heading.classList.remove('flash');
      return { flashed, end, own: getComputedStyle(heading, pseudo).backgroundColor };
    },
    { kind, name },
  );

test("a project's tab-bar label scrolls the sidebar to its heading and flashes it", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture });
  const heading = projectHeading(page, 'target');
  await expect(heading).not.toBeInViewport();

  const flash = await jumpAndRead(tabBarProject(page, 'target'), 'project', 'target');
  expect(flash).toEqual(expect.objectContaining({ flashed: true }));
  const { end, own } = flash as Flash;
  expect(end).toBe(own);
  await expect(heading).toBeInViewport();
});

test("a tab's click is no jump: its project and group stay folded, so the list stays as it was", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, history: { [grouped.id]: [] }, uiState: { ...defaultUi(), collapsedProjects: [TARGET], collapsedGroups: ['g-work'] } });
  const itsRow = row(page, grouped.title);
  await expect(itsRow).toBeHidden();

  await tabLabel(page, grouped.title).click();
  await expect(page.locator('#tabbar .tab.active')).toContainText(grouped.title);
  await expect(project(page, 'target')).toHaveClass(/\bcollapsed\b/);
  await expect(itsRow).toBeHidden();
});

test("a group's tab-bar label unfolds its project and group, scrolls to the group's heading and flashes it", async ({ app, page }) => {
  await app.boot({ plugins, ...fixture, uiState: { ...defaultUi(), collapsedProjects: [TARGET], collapsedGroups: ['g-work'] } });
  const work = group(page, 'Work');
  await expect(work).toBeHidden();

  const flash = await jumpAndRead(tabBarGroup(page, 'Work'), 'group', 'Work');
  expect(flash).toEqual(expect.objectContaining({ flashed: true }));
  const { end, own } = flash as Flash;
  expect(end).toBe(own);
  await expect(groupHeading(page, 'Work')).toBeInViewport();
  await expect(work).not.toHaveClass(/collapsed/);
  await expect(row(page, grouped.title)).toBeVisible();
});
