import type { SessionSummary } from '../../../../shared/types';
import type { ReadingView } from '../../../links/reading';
import { linkTooltipLines } from './link-marks';
import { entityKey, LAST_ACTIVE, modelLabel, sessionLabel, unstartableReason, worktreeMarkState } from '../../../rules/sessions';
import { setAsideLabel } from '../../../status/state-lines';
import { supersededLines } from '../../../status/superseded-mark';
import { relativeTime } from '../../../ui/time-words';
import type { HeaderLine, MenuItem } from '../../../ui/menu';
import { momentLine, type Moment } from '../../../ui/moments';
import type { View } from '../../../state/app';
import { groupNameOf, projName, tabWith } from '../../../state/views';
import { notLeftSentence } from '../../../rules/claude';
import { statusLines, type LinesView } from '../../../status/status-dot';
import type { SessionSurface } from '../../contract';
import { headerLines, tooltipLines } from '../../plugins/marks-drawn';

/**
 * WHAT IS SAID ABOUT A SESSION, in words: its menu's header, and its row's title and its meta line, which draw from here, so the row and the header cannot come to say those differently.
 */

/** The model to show for a session: the one it has switched to if we saw that happen, else the one that last answered. */
function modelOf(session: SessionSummary, view: View<'switchedModel'>): string {
  return view.switchedModel.get(session.id) ?? session.model;
}

/** When a session was last active, and the model it runs, as its row's meta line says them. */
export function activityMoment(session: SessionSummary, view: View<'switchedModel'>): Moment {
  const model = modelLabel(modelOf(session, view));
  const when = relativeTime(session.lastActivity);
  return { text: model ? `${when} · ${model}` : when, at: session.lastActivity, label: LAST_ACTIVE };
}

/** When a session was finished, as its row in the finished view says it; null for a session that is not finished. */
export function finishedMoment(session: SessionSummary, view: View<'finished'>): Moment | null {
  const ts = view.finished.get(entityKey(session));
  if (ts === undefined) return null;
  if (!ts) return { text: 'finished', at: null, label: 'Finished' };
  const at = new Date(ts).toISOString();
  return { text: `finished ${relativeTime(at)}`, at, label: 'Finished' };
}

/** Where a row drawn flat sits, where no heading says it: its project in All, and its group, ahead of the rest of its line; null where the scope says it all. */
export function whereOf(session: SessionSummary, view: View<'activeProject' | 'projectNames' | 'groupState'>): string | null {
  const group = groupNameOf(session, view);
  const parts = [...(view.activeProject === null ? [projName(session.repoRoot, view)] : []), ...(group ? [group] : [])];
  return parts.length > 0 ? parts.join(' › ') : null;
}

/**
 * What a session row's tooltip says, everything the row shows: its name, why it cannot start, its line in full, each state it is in as its dot says them, its set-aside mark and its worktree, its moment and when it was last active where that is another, each link of a kind that names its links there with what the list says of it, and its whole note.
 * `line` is the row's line as drawn, `moment` the one it gives (`Moment`).
 */
export function rowTooltip(session: SessionSummary, view: RowTooltipView, line: string, moment: Moment): string {
  const setAside = view.setAside.get(entityKey(session));
  const note = view.notes.get(entityKey(session));
  const lines = [
    sessionLabel(session),
    unstartableReason(session),
    line,
    ...statusLines(session.id, view).map(({ text }) => text),
    setAside && setAsideLabel(setAside),
    worktreeMarkState(session)?.tooltip,
    supersededLines(session.supersededCopies),
    moment.at && momentLine(moment.label, moment.at),
    moment.label !== LAST_ACTIVE && momentLine(LAST_ACTIVE, session.lastActivity),
    ...linkTooltipLines(session, view),
    note && `Note: ${note}`,
    ...tooltipLines(session.id),
  ];
  return lines.filter((part): part is string => typeof part === 'string' && part !== '').join('\n');
}

/** What a row's tooltip reads from the store. */
export type RowTooltipView = LinesView & ReadingView & View<'notes'>;

/** A moment as a header line says it, in full where it is known ("Finished: Tue 3 Nov, 09:00"), else its label alone. */
function exactMoment({ label, at }: Moment): string {
  return at ? momentLine(label, at) : label;
}

/**
 * What a session's menu opens with: its title, then where it is filed, each state it is in on a line of its own with its dot, a stop claude has not left, its set-aside mark, when it was active and on what model, when it was finished, its worktree, its note's first line, what the plugins' marks add on `surface`, and why it cannot run.
 * Every state, where its one dot shows the strongest: a session ready and needing you says both (decided 2026-10-28).
 * Its moments are given in full, where its row says how long ago (decided 2026-11-16).
 */
export function sessionHeader(
  session: SessionSummary,
  view: View<'projectNames' | 'groupState' | 'statuses' | 'backgroundTasks' | 'acked' | 'needsYou' | 'setAside' | 'tabs' | 'switchedModel' | 'notes' | 'finished' | 'settings' | 'needsYouTypes' | 'pluginLinks'>,
  surface: SessionSurface = 'row',
): MenuItem {
  const where = [projName(session.repoRoot, view), groupNameOf(session, view)].filter(Boolean).join(' · ');
  const note = view.notes.get(entityKey(session))?.split('\n')[0];
  const setAside = view.setAside.get(entityKey(session));
  const tab = tabWith(session.id, view);
  const model = modelLabel(modelOf(session, view));
  const finished = finishedMoment(session, view);
  const after = [
    tab && notLeftSentence(tab),
    setAside && setAsideLabel(setAside),
    [exactMoment(activityMoment(session, view)), model].filter(Boolean).join(' · '),
    finished && exactMoment(finished),
    worktreeMarkState(session)?.tooltip,
    note,
    ...headerLines(session.id, surface),
    unstartableReason(session),
  ];
  const lines: HeaderLine[] = [...(where ? [where] : []), ...statusLines(session.id, view), ...after.filter((line): line is string => Boolean(line))];
  return { label: sessionLabel(session), header: lines };
}
