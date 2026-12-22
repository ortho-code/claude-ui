import { describe, expect, it } from 'vitest';
import { appWordsOf, renameMeta, renamingOf, settingsEdits } from '../../../../src/main/config/full-names-move';
import { appNeedsYou } from '../../../renderer/support/bundled';
import type { Meta } from '../../../../src/main/sessions/meta-store';
import { PAGE, TICKET, TICKETS, ticketKinds } from '../../../tickets';

/** The tickets fixture's needs-you types and category by their full names, one of them sharing its own id with a type of the app's. */
const NEEDS_YOU = ['ticket.done', 'ticket.reopened', 'to-review', 'app.was-running'].map((own) => `${TICKETS}/${own}`);
const renaming = renamingOf(ticketKinds, NEEDS_YOU, new Set(['app.was-running', 'finish-up']));

describe('renamingOf', () => {
  it("maps each kind, each of its fields and each needs-you type and category to its full name by the bare name it had, but a name the app has itself", () => {
    expect(Object.fromEntries(renaming.formerly)).toEqual({
      ticket: TICKET,
      'ticket.state': `${TICKET}.state`,
      page: PAGE,
      'ticket.done': `${TICKETS}/ticket.done`,
      'ticket.reopened': `${TICKETS}/ticket.reopened`,
      'to-review': `${TICKETS}/to-review`,
    });
  });
});

describe('appWordsOf', () => {
  it("holds the app's fields and their values, its needs-you ids, its row marks, statuses and needs-you, and none of a plugin's in force", () => {
    const words = appWordsOf(appNeedsYou());
    for (const word of ['is', 'has', 'note', 'set-aside', 'due', 'app.was-running', 'back-to-work', 'pin', 'closed', 'needs-you']) expect(words).toContain(word);
    for (const word of ['blocked', 'owner', 'ticket']) expect(words).not.toContain(word);
  });

  it("leaves note the app's, so a plugin's kind of that own id is not renamed into, whether the app has the word now or has given it to a plugin it ships", () => {
    const kind = { ...ticketKinds[0], id: 'acme/jots/note' };
    expect(renamingOf([kind], [], appWordsOf(appNeedsYou())).formerly.has('note')).toBe(false);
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

  it("moves a needsYou entry naming a plugin's type bare to its full name, its queries and category renamed, and leaves the app's own entries", () => {
    const needsYou = { 'ticket.reopened': { when: 'ticket.state:open', from: 'ticket.state:done', category: 'to-review' }, 'app.was-running': { enabled: false } };
    expect(settingsEdits({ needsYou }, renaming)).toEqual([
      { path: ['needsYou', `${TICKETS}/ticket.reopened`], value: { when: `${TICKET}.state:open`, from: `${TICKET}.state:done`, category: `${TICKETS}/to-review` } },
      { path: ['needsYou', 'ticket.reopened'], value: undefined },
    ]);
  });

  it('keeps an entry the file gives by the full name already over the bare one, which it takes out', () => {
    expect(settingsEdits({ needsYou: { 'ticket.done': { enabled: false }, [`${TICKETS}/ticket.done`]: { enabled: true } } }, renaming)).toEqual([{ path: ['needsYou', 'ticket.done'], value: undefined }]);
  });

  it("renames the looks' entries and what they look like, and the strength order's entries", () => {
    expect(settingsEdits({ looks: { 'to-review': { colour: 'teal' }, 'finish-up': { looksLike: 'to-review' } }, strength: ['waiting', 'to-review', 'needs-you'] }, renaming)).toEqual([
      { path: ['looks', `${TICKETS}/to-review`], value: { colour: 'teal' } },
      { path: ['looks', 'to-review'], value: undefined },
      { path: ['looks', 'finish-up', 'looksLike'], value: `${TICKETS}/to-review` },
      { path: ['strength'], value: ['waiting', `${TICKETS}/to-review`, 'needs-you'] },
    ]);
  });
});

describe('renameMeta', () => {
  it("renames each reason's type and link, standing or settled, and what each type was seen as, by its id and both its queries, but a reason of the app's", () => {
    const meta = {
      heldLinks: {},
      needsYou: { a: [{ type: 'ticket.done', at: 1, link: { kind: 'ticket', key: 'T-1' } }, { type: 'app.was-running', at: 2, how: 'quit' }] },
      needsYouHistory: { a: [{ type: 'ticket.done', at: 1, link: { kind: 'ticket', key: 'T-2' }, settled: 3, by: 'cleared' }] },
      needsYouSeen: { 'ticket.reopened': { query: 'ticket.state:open\nticket.state:done', pairs: {} } },
      ui: { query: 'needs:to-review' },
    } as unknown as Meta;
    expect(renameMeta(meta, renaming)).toBe(true);
    expect(meta.needsYou.a).toEqual([{ type: `${TICKETS}/ticket.done`, at: 1, link: { kind: TICKET, key: 'T-1' } }, { type: 'app.was-running', at: 2, how: 'quit' }]);
    expect(meta.needsYouHistory).toMatchObject({ a: [{ type: `${TICKETS}/ticket.done`, link: { kind: TICKET, key: 'T-2' } }] });
    expect(meta.needsYouSeen).toEqual({ [`${TICKETS}/ticket.reopened`]: { query: `${TICKET}.state:open\n${TICKET}.state:done`, pairs: {} } });
    expect(meta.ui.query).toBe(`needs:${TICKETS}/to-review`);
    expect(renameMeta(meta, renaming)).toBe(false);
  });
});
