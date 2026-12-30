import { DataFile } from '@ortho-code/claude-ui-plugin-kit/main';
import type { HistoryPin } from '../calls';

/** How much of what was pinned a pin keeps: enough to recognise it in a list of pins, and a pin stays a few hundred bytes. */
const PIN_TEXT = 300;

/**
 * The pins as kept, each only whole: a pin missing its session or its text is nothing a list could show.
 * One without a kind is a request's, which is all a pin could be before claude's messages could be pinned.
 */
export function pinsOf(raw: unknown): Record<string, HistoryPin> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const pins: Record<string, HistoryPin> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const pin = value as Record<string, unknown>;
    if (typeof pin.session !== 'string' || typeof pin.text !== 'string' || typeof pin.time !== 'string') continue;
    pins[id] = {
      kind: pin.kind === 'reply' ? 'reply' : 'request',
      session: pin.session,
      text: pin.text,
      time: pin.time,
      pinnedAt: typeof pin.pinnedAt === 'number' && Number.isFinite(pin.pinnedAt) ? pin.pinnedAt : 0,
    };
  }
  return pins;
}

/**
 * `pins` with request or message `id` pinned with what a list of pins shows of it, or unpinned where it is pinned.
 * The pin arrives from the window code, so a malformed one is refused here, the same way a malformed kept one is dropped on read.
 */
export function toggled(pins: Record<string, HistoryPin>, id: string, pin: Pick<HistoryPin, 'kind' | 'session' | 'text' | 'time'>, now: number): Record<string, HistoryPin> {
  // Typed as what the window code should send; checked as what it might.
  const given = pin as Partial<Record<keyof typeof pin, unknown>> | undefined;
  const next = { ...pins };
  if (id in next) delete next[id];
  else if (id && (given?.kind === 'request' || given?.kind === 'reply') && typeof given.session === 'string' && typeof given.text === 'string' && typeof given.time === 'string') {
    next[id] = { kind: given.kind, session: given.session, text: given.text.slice(0, PIN_TEXT), time: given.time, pinnedAt: now };
  }
  return next;
}

/** The pins, kept in the history's data folder. */
export const pinsFile = new DataFile<Record<string, HistoryPin>>('pins.json', pinsOf, 'history');
