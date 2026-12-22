import { describe, expect, it } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { viewsOf, viewsWithChanges, type ViewDef } from '../../../../src/shared/views/view';
import { PAGE, TICKET, ticketsNeedsYou } from '../../../tickets';
import { bundledViews } from '../../../renderer/support/views';

const fields = coreFields(ticketsNeedsYou());
const read = (...json: unknown[]): ReturnType<typeof viewsOf> => viewsOf(json.map((one, at) => ({ name: `v${at}.jsonc`, json: one })), fields);
const flat = { id: 'mine', name: 'Mine', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
const sectioned = { id: 'split', name: 'Split', query: '', sections: [{ id: 'a', name: 'A', query: 'is:worktree', sort: 'activity', lines: 'time' }] };

describe('the views the app ships', () => {
  it('are Everything alone, read without a mistake: every session, by project, none left out', () => {
    expect(bundledViews()).toEqual([{ id: 'everything', name: 'Everything', query: '', groupBy: 'project', sort: 'activity', nest: true }]);
  });
});

describe('a view file', () => {
  it('reads a view that floats rows by a query', () => {
    const floating = { ...flat, floats: 'is:running' };
    expect(read(floating)).toEqual({ views: [floating], problems: [] });
  });

  it('reads a flat view and one with sections, in the order of their files', () => {
    const { views, problems } = read(sectioned, flat);
    expect(problems).toEqual([]);
    expect(views).toEqual([sectioned, flat]);
  });

  it('names a file with a mistake and leaves it out whole', () => {
    expect(read({ ...flat, sort: 'size' }).problems).toEqual(['v0.jsonc: "sort" is "size", not one of "activity", "activity-oldest", "strength", "project", "asking-then-project"']);
    expect(read({ ...flat, query: 'is:pin' }).problems[0]).toMatch(/^v0\.jsonc: "query" does not read: /);
    expect(read({ ...flat, colour: 'red' }).problems).toEqual(['v0.jsonc: a view has no "colour"']);
    expect(read({ ...flat, order: 5 }).problems).toEqual(['v0.jsonc: a view has no "order"']);
    expect(read({ ...flat, enabled: false }).problems).toEqual(['v0.jsonc: a view has no "enabled"']);
    expect(read({ ...flat, nestUnderParents: true }).problems).toEqual(['v0.jsonc: "nestUnderParents" is "nest" now, since nesting is a plugin\'s']);
    expect(read({ ...flat, groupBy: undefined }).problems).toEqual(['v0.jsonc: "groupBy" is missing']);
    expect(read({ ...sectioned, sort: 'activity' }).problems).toEqual(['v0.jsonc: a view with "sections" has no "groupBy", "sort" or "floats": each section has its own order']);
    expect(read({ ...sectioned, floats: 'is:worktree' }).problems).toEqual(['v0.jsonc: a view with "sections" has no "groupBy", "sort" or "floats": each section has its own order']);
    expect(read({ ...flat, floats: 'is:pin' }).problems[0]).toMatch(/^v0\.jsonc: "floats" does not read: /);
    expect(read({ ...sectioned, sections: [{ id: 'a', name: 'A', query: '', sort: 'activity', lines: 'wide' }] }).problems).toEqual(['v0.jsonc: a section "a": "lines" is "wide", not one of "time", "state", "compact"']);
    expect(read({ ...sectioned, sections: [...sectioned.sections, ...sectioned.sections] }).problems).toEqual(['v0.jsonc: two sections have the id "a"']);
    expect(read(flat, { ...flat }).problems).toEqual(['v0.jsonc, v1.jsonc: all have the id "mine", so none is used']);
    expect(read(flat, { ...flat }).views).toEqual([]);
  });

  it('reads a section that counts, and names a view with two', () => {
    const counting = { ...sectioned, sections: [{ ...sectioned.sections[0], counts: true }, { id: 'b', name: 'B', query: '', sort: 'activity', lines: 'time' }] };
    expect(read(counting).views[0].sections?.map((section) => section.counts)).toEqual([true, undefined]);
    expect(read({ ...counting, sections: counting.sections.map((section) => ({ ...section, counts: true })) }).problems).toEqual(['v0.jsonc: two sections say "counts": a panel showing the view counts one']);
    expect(read({ ...sectioned, sections: [{ ...sectioned.sections[0], counts: 'yes' }] }).problems).toEqual(['v0.jsonc: a section "a": "counts" is not true or false']);
  });

  it("lets a section leave out the app's own marks and each kind of link's by its id, and names every one it can where one is not", () => {
    const hiding = (hides: unknown): unknown => ({ ...sectioned, sections: [{ ...sectioned.sections[0], hides }] });
    expect(read(hiding([TICKET, PAGE, 'clock'])).problems).toEqual([]);
    expect(read(hiding(['ticket'])).problems).toEqual([`v0.jsonc: a section "a": "hides" is not a list of "${TICKET}", "${PAGE}", "worktree", "siblings", "clock"`]);
  });

  it('lets a section leave out the mark of a plugin not in force, which hides nothing, as a name of one in a query holds of nothing', () => {
    const hiding = { ...sectioned, sections: [{ ...sectioned.sections[0], hides: ['acme/stars/star', 'worktree'] }] };
    expect(viewsOf([{ name: 'v0.jsonc', json: hiding }], { ...fields, out: [{ name: 'acme/stars', why: 'it is switched off in the settings' }] }).problems).toEqual([]);
    expect(read(hiding).problems).toEqual([`v0.jsonc: a section "a": "hides" is not a list of "${TICKET}", "${PAGE}", "worktree", "siblings", "clock"`]);
  });

  it("names the full name of a plugin's field that a query names bare", () => {
    expect(read({ ...flat, query: 'ticket.state:done' }).problems).toEqual([`v0.jsonc: "query" does not read: There is no field ticket.state:; it is ${TICKET}.state: now.`]);
  });
});

describe('views in settings.json', () => {
  const shipped = (): ViewDef[] => read(flat, sectioned).views;
  const applied = (changes: Record<string, unknown>): ReturnType<typeof viewsWithChanges> => viewsWithChanges(shipped(), changes, fields);

  it('changes a view field by field, every other field as shipped, in its place', () => {
    const { views, problems } = applied({ mine: { name: 'Lately' } });
    expect(problems).toEqual([]);
    const place = shipped().findIndex((view) => view.id === 'mine');
    expect(views[place]).toEqual({ ...shipped()[place], name: 'Lately' });
  });

  it("changes a section by its id, field by field, the view's other sections as shipped", () => {
    const two = { ...sectioned, sections: [...sectioned.sections, { id: 'b', name: 'B', query: 'active:<today-30d', sort: 'activity-oldest', lines: 'time' }] };
    const { views, problems } = viewsWithChanges(read(two).views, { split: { sections: { b: { name: 'B, sooner', query: 'active:<today-14d' } } } }, fields);
    expect(problems).toEqual([]);
    const split = views.find((view) => view.id === 'split')!;
    const before = read(two).views[0];
    expect(split.sections).toEqual([before.sections![0], { ...before.sections![1], name: 'B, sooner', query: 'active:<today-14d' }]);
    expect(split.query).toBe(before.query);
  });

  it('names a change that leaves two sections counting', () => {
    const two = { ...sectioned, sections: [{ ...sectioned.sections[0], counts: true }, { id: 'b', name: 'B', query: '', sort: 'activity', lines: 'time' }] };
    expect(viewsWithChanges(read(two).views, { split: { sections: { b: { counts: true } } } }, fields).problems).toEqual(['"split": two sections say "counts": a panel showing the view counts one']);
  });

  it('names what cannot be used: an id nothing ships, a field that does not read, a section that is not there, an order on a view with sections', () => {
    expect(applied({ theirs: { name: 'x' } }).problems).toEqual(['"theirs": nothing the app ships has the id "theirs"']);
    expect(applied({ mine: { query: 'is:pin' } }).problems[0]).toMatch(/^"mine": "query" does not read: /);
    expect(applied({ split: { sections: { later: { name: 'x' } } } }).problems).toEqual(['"split": section "later": nothing the app ships has the id "later"']);
    expect(applied({ mine: { sections: { a: {} } } }).problems).toEqual(['"mine": has no sections to change']);
    expect(applied({ split: { sort: 'activity' } }).problems).toEqual(['"split": a view with sections has no "groupBy", "sort" or "floats" to change']);
    expect(applied({ split: { floats: 'is:worktree' } }).problems).toEqual(['"split": a view with sections has no "groupBy", "sort" or "floats" to change']);
    expect(applied({ mine: { floats: 'is:pin' } }).problems[0]).toMatch(/^"mine": "floats" does not read: /);
    expect(applied({ mine: { enabled: false } }).problems).toEqual(['"mine": a view has no "enabled" to change']);
  });
});
