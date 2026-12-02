import type { SessionSummary } from '../../../../shared/types';
import type { ProjectTree } from '../../../rules/session-list';
import { entityKey } from '../../../rules/sessions';
import { chevronIcon } from '../../../ui/svg';
import { finishedLines, finishedShown, renderedSections, sidebarRows } from './drawn';
import { drawRow, showNesting, updateRow, type RowView } from './rows';

/**
 * A PARENT'S FINISHED CHILDREN, under it where a view nests a piece of work: a "Finished N" line as its last child, which shows them in place, as children, and hides them again, for as long as the window runs (decided 2026-12-02).
 * Folding the parent, which its hub does while it has unfinished children drawn under it, hides the line and them with those (`applyFolds`).
 */

/** `members`, one group's or the loose sessions' rows in the order of `sessions`, with each parent's line, and its finished children where shown, after the parent's last child. */
export function withFinishedLines(members: readonly HTMLElement[], sessions: readonly SessionSummary[], project: ProjectTree, view: RowView, redraw: () => void): HTMLElement[] {
  const out = [...members];
  const keys = sessions.map(entityKey);
  for (const [parent, finished] of [...project.finishedChildren].reverse()) {
    const at = keys.indexOf(parent);
    if (at === -1) continue;
    const block = [parent, ...(project.children.get(parent) ?? [])];
    const after = Math.max(...block.map((key) => keys.indexOf(key))) + 1;
    const shown = finishedShown.has(parent);
    const rows = shown ? finished.map((session) => finishedRow(session, view)) : [];
    out.splice(after, 0, lineFor(parent, finished.length, shown, redraw), ...rows);
    // A parent folds only what is drawn under it while it has unfinished children there (`showNesting`); with none, its hub folds nothing, so its line stays in sight.
    const folding = renderedSections.parents.get(parent);
    if (folding !== undefined) renderedSections.parents.set(parent, [...folding, ...rows.map((row) => row.dataset.key ?? '')]);
  }
  return out;
}

function finishedRow(session: SessionSummary, view: RowView): HTMLElement {
  const row = drawRow(sidebarRows, entityKey(session));
  updateRow(sidebarRows, row, session, view);
  showNesting(row, true, 0);
  return row;
}

/** The parent's line, built once and kept, saying how many of its children are finished and whether they show. */
function lineFor(parent: string, count: number, shown: boolean, redraw: () => void): HTMLButtonElement {
  let line = finishedLines.get(parent);
  if (!line) {
    line = document.createElement('button');
    line.type = 'button';
    line.className = 'finished-children';
    line.addEventListener('click', () => {
      if (finishedShown.has(parent)) finishedShown.delete(parent);
      else finishedShown.add(parent);
      redraw();
    });
    finishedLines.set(parent, line);
  }
  line.innerHTML = `${chevronIcon(shown ? 'down' : 'right', 10)}<span>Finished ${count}</span>`;
  line.setAttribute('aria-expanded', String(shown));
  return line;
}
