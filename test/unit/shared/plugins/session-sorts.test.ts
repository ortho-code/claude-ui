import { describe, expect, it } from 'vitest';
import type { SessionFieldManifest } from '../../../../src/shared/plugins/contract';
import type { Said } from '../../../../src/shared/plugins/manifest-fields';
import { checkSessionSorts, sessionSortOf } from '../../../../src/shared/plugins/session-sorts';

const FIELDS: SessionFieldManifest[] = [
  { id: 'later', kind: 'is', words: 'set aside', from: '', search: false, pill: null, icon: 'list' },
  { id: 'due', kind: 'moment', words: 'when it comes back', from: '/due', search: false, pill: null, icon: 'list' },
];
const check = (raw: unknown): { sorts: ReturnType<typeof checkSessionSorts>; problems: string[] } => {
  const said: Said = { problems: [], notes: [] };
  return { sorts: checkSessionSorts(raw, FIELDS, said), problems: said.problems };
};

describe("a plugin's sorts", () => {
  it('reads a sort by one of its moment fields within one of its is or has fields, and turns their ids into where they read', () => {
    const { sorts, problems } = check([{ id: 'due', words: 'Soonest first', by: 'due', within: 'later' }]);
    expect(problems).toEqual([]);
    expect(sorts.map((sort) => sessionSortOf('acme/later', sort, FIELDS))).toEqual([{ name: 'acme/later/due', plugin: 'acme/later', words: 'Soonest first', by: '/due', within: '' }]);
  });

  it('names a sort whose by is no moment field, whose within is a moment field, or whose id is taken, and leaves it out', () => {
    const { sorts, problems } = check([
      { id: 'a', words: 'A', by: 'later' },
      { id: 'b', words: 'B', by: 'due', within: 'due' },
      { id: 'c', words: 'C', by: 'due' },
      { id: 'c', words: 'C again', by: 'due' },
    ]);
    expect(sorts.map((sort) => sort.id)).toEqual(['c']);
    expect(problems).toEqual([
      'sorts[0].by later is not one of the plugin\'s session fields of kind "moment".',
      'sorts[1].within "due" is not one of the plugin\'s session fields of kind "is" or "has".',
      'sorts[3].id c is another sort\'s of the plugin.',
    ]);
  });
});
