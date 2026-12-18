import { describe, expect, it } from 'vitest';
import { renameMeta, renamingOf, settingsEdits } from '../../../../src/main/config/full-names-move';
import type { Meta } from '../../../../src/main/sessions/meta-store';
import { PAGE, TICKET, ticketKinds } from '../../../tickets';

const renaming = renamingOf(ticketKinds);

describe('renamingOf', () => {
  it("maps each kind and each of its fields to its full name by the bare name it had", () => {
    expect(Object.fromEntries(renaming.formerly)).toEqual({ ticket: TICKET, 'ticket.state': `${TICKET}.state`, page: PAGE });
  });
});

describe('settingsEdits', () => {
  it("renames a section's query and the marks it hides, and names no edit where nothing is bare", () => {
    const views = { 'acme/tickets/split': { sections: { mine: { query: 'is:pinned OR ticket:owner', hides: ['pin', 'ticket'] }, other: { query: 'is:running' } } } };
    expect(settingsEdits({ views }, renaming)).toEqual([
      { path: ['views', 'acme/tickets/split', 'sections', 'mine', 'query'], value: `is:pinned OR ${TICKET}:owner` },
      { path: ['views', 'acme/tickets/split', 'sections', 'mine', 'hides'], value: ['pin', TICKET] },
    ]);
    expect(settingsEdits({ views: { x: { query: 'is:pinned' } }, sessionActions: { hidden: ['fork'] } }, renaming)).toEqual([]);
  });

  it("renames a needs-you type's query and the query it must come from, as needsYou changes them", () => {
    expect(settingsEdits({ needsYou: { 'ticket.reopened': { when: 'ticket.state:open', from: 'ticket.state:done' }, 'app.reminder': { enabled: false } } }, renaming)).toEqual([
      { path: ['needsYou', 'ticket.reopened', 'when'], value: `${TICKET}.state:open` },
      { path: ['needsYou', 'ticket.reopened', 'from'], value: `${TICKET}.state:done` },
    ]);
  });
});

describe('renameMeta', () => {
  it("renames each reason's link, standing or settled, and both queries each type was seen with, leaving its type as it is", () => {
    const meta = {
      heldLinks: {},
      needsYou: { a: [{ type: 'ticket.blocked', at: 1, link: { kind: 'ticket', key: 'T-1' } }, { type: 'app.reminder', at: 2 }] },
      needsYouHistory: { a: [{ type: 'ticket.done', at: 1, link: { kind: 'ticket', key: 'T-2' }, settled: 3, by: 'cleared' }] },
      needsYouSeen: { 'ticket.reopened': { query: 'ticket.state:open\nticket.state:done', pairs: {} } },
      ui: { query: '' },
    } as unknown as Meta;
    expect(renameMeta(meta, renaming)).toBe(true);
    expect(meta.needsYou.a).toEqual([{ type: 'ticket.blocked', at: 1, link: { kind: TICKET, key: 'T-1' } }, { type: 'app.reminder', at: 2 }]);
    expect(meta.needsYouHistory).toMatchObject({ a: [{ type: 'ticket.done', link: { kind: TICKET, key: 'T-2' } }] });
    expect(meta.needsYouSeen).toEqual({ 'ticket.reopened': { query: `${TICKET}.state:open\n${TICKET}.state:done`, pairs: {} } });
    expect(renameMeta(meta, renaming)).toBe(false);
  });
});
