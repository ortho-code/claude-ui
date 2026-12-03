import { describe, expect, it } from 'vitest';
import { coreFields } from '../../../../src/shared/query/fields';
import { APP_VIEW_ORDER, viewsOf, viewsWithChanges, type ViewDef } from '../../../../src/shared/views/view';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { bundledViews } from '../../../renderer/support/views';

const fields = coreFields(bundledNeedsYou());
const read = (...json: unknown[]): ReturnType<typeof viewsOf> => viewsOf(json.map((one, at) => ({ name: `v${at}.jsonc`, json: one })), fields);
const flat = { id: 'mine', name: 'Mine', query: 'is:pinned', groupBy: 'none', sort: 'activity' };
const sectioned = { id: 'split', name: 'Split', query: '', sections: [{ id: 'a', name: 'A', query: 'is:pinned', sort: 'activity', lines: 'time' }] };

describe('the views the app ships', () => {
  it('read without a mistake, each in the order the app lists its views in, and no other', () => {
    expect(bundledViews().map((view) => view.id)).toEqual(APP_VIEW_ORDER);
  });

  it('hold the review both of its numbers of days, 30', () => {
    const review = bundledViews().find((view) => view.id === 'review')!;
    expect(review.query).toBe('-is:working -is:finished -is:set-aside -kept:>=today-30d');
    expect(review.sections?.map((section) => section.query)).toEqual(['is:ready-to-finish', 'active:<today-30d']);
  });
});

describe('a view file', () => {
  it('reads a flat view and one with sections, by id', () => {
    const { views, problems } = read(sectioned, flat);
    expect(problems).toEqual([]);
    expect(views).toEqual([flat, sectioned]);
  });

  it('names a file with a mistake and leaves it out whole', () => {
    expect(read({ ...flat, sort: 'size' }).problems).toEqual(['v0.jsonc: "sort" is "size", not one of "activity", "activity-oldest", "strength", "project", "due", "asking-then-project"']);
    expect(read({ ...flat, query: 'is:pin' }).problems[0]).toMatch(/^v0\.jsonc: "query" does not read: /);
    expect(read({ ...flat, colour: 'red' }).problems).toEqual(['v0.jsonc: a view has no "colour"']);
    expect(read({ ...flat, order: 5 }).problems).toEqual(['v0.jsonc: a view has no "order"']);
    expect(read({ ...flat, enabled: false }).problems).toEqual(['v0.jsonc: a view has no "enabled"']);
    expect(read({ ...flat, groupBy: undefined }).problems).toEqual(['v0.jsonc: "groupBy" is missing']);
    expect(read({ ...sectioned, sort: 'activity' }).problems).toEqual(['v0.jsonc: a view with "sections" has no "groupBy" or "sort": each section has its own order']);
    expect(read({ ...sectioned, sections: [{ id: 'a', name: 'A', query: '', sort: 'activity', lines: 'wide' }] }).problems).toEqual(['v0.jsonc: a section "a": "lines" is "wide", not one of "time", "state", "compact"']);
    expect(read({ ...sectioned, sections: [...sectioned.sections, ...sectioned.sections] }).problems).toEqual(['v0.jsonc: two sections have the id "a"']);
    expect(read(flat, { ...flat }).problems).toEqual(['v0.jsonc, v1.jsonc: all have the id "mine", so none is used']);
    expect(read(flat, { ...flat }).views).toEqual([]);
  });

  it("lets a section leave out the app's own marks and each kind of link's by its id, and names every one it can where one is not", () => {
    const hiding = (hides: unknown): unknown => ({ ...sectioned, sections: [{ ...sectioned.sections[0], hides }] });
    expect(read(hiding(['pin', 'pr', 'artifact', 'superseded'])).problems).toEqual([]);
    expect(read(hiding(['story'])).problems).toEqual(['v0.jsonc: a section "a": "hides" is not a list of "pin", "pr", "artifact", "note", "set-aside", "worktree", "siblings", "clock", "superseded"']);
  });
});

describe('views in settings.json', () => {
  const shipped = (): ViewDef[] => bundledViews();
  const applied = (changes: Record<string, unknown>): ReturnType<typeof viewsWithChanges> => viewsWithChanges(shipped(), changes, fields);

  it('changes a view field by field, every other field as shipped, in its place', () => {
    const { views, problems } = applied({ recent: { name: 'Lately' } });
    expect(problems).toEqual([]);
    const place = shipped().findIndex((view) => view.id === 'recent');
    expect(views[place]).toEqual({ ...shipped()[place], name: 'Lately' });
  });

  it("changes a section by its id, field by field, the view's other sections as shipped", () => {
    const { views, problems } = applied({ review: { sections: { untouched: { name: 'Untouched 14+ days', query: 'active:<today-14d' } } } });
    expect(problems).toEqual([]);
    const review = views.find((view) => view.id === 'review')!;
    const before = shipped().find((view) => view.id === 'review')!;
    expect(review.sections).toEqual([before.sections![0], { ...before.sections![1], name: 'Untouched 14+ days', query: 'active:<today-14d' }]);
    expect(review.query).toBe(before.query);
  });

  it('names what cannot be used: an id nothing ships, a field that does not read, a section that is not there, an order on a view with sections', () => {
    expect(applied({ mine: { name: 'x' } }).problems).toEqual(['"mine": nothing the app ships has the id "mine"']);
    expect(applied({ recent: { query: 'is:pin' } }).problems[0]).toMatch(/^"recent": "query" does not read: /);
    expect(applied({ review: { sections: { later: { name: 'x' } } } }).problems).toEqual(['"review": section "later": nothing the app ships has the id "later"']);
    expect(applied({ recent: { sections: { a: {} } } }).problems).toEqual(['"recent": has no sections to change']);
    expect(applied({ now: { sort: 'activity' } }).problems).toEqual(['"now": a view with sections has no "groupBy" or "sort" to change']);
    expect(applied({ finished: { enabled: false } }).problems).toEqual(['"finished": a view has no "enabled" to change']);
  });
});
