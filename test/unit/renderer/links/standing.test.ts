import { describe, expect, it } from 'vitest';
import { detailLines, markOf, NO_VERDICT, rollUpTone, standingOf, type Verdict } from '../../../../src/renderer/links/standing';
import type { Link } from '../../../../src/shared/links/link';
import { ticketKinds, ticketsNeedsYou } from '../../../tickets';
import { session } from '../../renderer/fixtures';

/** The needs-you types, the app's and the tickets fixture's, whose roles say whose turn a state is. */
const REGISTRY = ticketsNeedsYou();

describe('rollUpTone', () => {
  it('takes whatever most needs a person, a link yours to look at again after one ready for you', () => {
    expect(rollUpTone(['muted', 'normal', 'again', 'positive', 'attention', 'danger'])).toBe('danger');
    expect(rollUpTone(['muted', 'normal', 'again', 'positive', 'attention'])).toBe('attention');
    expect(rollUpTone(['muted', 'normal', 'again', 'positive'])).toBe('positive');
    expect(rollUpTone(['muted', 'normal', 'again'])).toBe('again');
    expect(rollUpTone(['muted', 'normal'])).toBe('normal');
  });

  it('is muted when every link is', () => {
    expect(rollUpTone(['muted', 'muted'])).toBe('muted');
  });

  it('is normal for none', () => {
    expect(rollUpTone([])).toBe('normal');
  });
});

/** The tickets fixture's kind, whose standing is declared as rules. */
const ticket = ticketKinds[0];

const link = (role: string | null): Link => ({ kind: 'ticket', key: 'T-7', label: 'T-7', details: [], muted: false, opens: { url: 'https://x/7' }, role, state: null });

describe('a standing declared as rules', () => {
  it('knows nothing of a link its plugin says nothing of, which sets no colour', () => {
    expect(standingOf(ticket).verdict(session({ id: 's' }), link('owner'), { known: () => undefined }, REGISTRY)).toEqual(NO_VERDICT);
  });
});

describe('markOf', () => {
  it('rolls links up to the strongest ink and counts those that set it by how each is counted', () => {
    const danger = (counted: string): Pick<Verdict, 'tone' | 'look' | 'counted'> => ({ tone: 'danger', look: null, counted });
    expect(markOf([danger('with failing checks'), danger('with failing checks'), danger('blocked'), { tone: 'positive', look: null, counted: 'ready for review' }])).toEqual({ tone: 'danger', look: null, says: '2 with failing checks, 1 blocked' });
  });

  it('takes the look of the first link inked again, and says nothing where none of them is counted', () => {
    expect(markOf([{ tone: 'again', look: 'ticket.commented', counted: null }])).toEqual({ tone: 'again', look: 'ticket.commented', says: null });
  });
});

describe('detailLines', () => {
  const moment = (at: number): string => `at ${new Date(at).toISOString().slice(0, 10)}`;
  const verdict: Verdict = { tone: 'normal', words: 'open', look: null, waitsOn: 'the reviewers', counted: null };

  it('writes a moment after its text, and puts the standing’s words and who the link waits on in its place', () => {
    expect(detailLines(['acme/tickets', { standing: true }, { text: 'open since', at: '2026-11-10T08:30:00Z' }], verdict, moment)).toEqual(['acme/tickets', 'open', 'waiting on the reviewers', 'open since at 2026-11-10']);
  });

  it('writes the standing’s moment after its words, and leaves its place out while nothing is known', () => {
    expect(detailLines([{ standing: true, at: '2026-09-29T14:02:00Z' }], { ...verdict, words: 'done', waitsOn: null }, moment)).toEqual(['done at 2026-09-29']);
    expect(detailLines(['acme/tickets', { standing: true }], NO_VERDICT, moment)).toEqual(['acme/tickets']);
  });
});
