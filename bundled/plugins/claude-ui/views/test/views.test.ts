import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';

let plugin: PluginRead;
beforeAll(async () => {
  // With the pins plugin the app ships beside it, whose pinned sessions Unfinished floats and whose star Now's sections hide.
  plugin = await readPlugin(path.resolve(__dirname, '..'), [await readPlugin(path.resolve(__dirname, '../..', 'pins'))]);
});

describe('the views plugin', () => {
  it('reads without a mistake, its views in the order its manifest lists them, each named after the plugin', () => {
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
    expect(plugin.views.map((view) => view.id)).toEqual(['claude-ui/views/unfinished', 'claude-ui/views/recent', 'claude-ui/views/finished', 'claude-ui/views/review', 'claude-ui/views/now']);
  });

  it('holds the review both of its numbers of days, 30', () => {
    const review = plugin.views.find((view) => view.id === 'claude-ui/views/review')!;
    expect(review.query).toBe('-is:working -is:finished -is:set-aside -kept:>=today-30d');
    expect(review.sections?.map((section) => section.query)).toEqual(['is:ready-to-finish', 'active:<today-30d']);
  });

  it('counts Now by its Needs you section', () => {
    const now = plugin.views.find((view) => view.id === 'claude-ui/views/now')!;
    expect(now.sections?.filter((section) => section.counts === true).map((section) => section.id)).toEqual(['needs-you']);
  });
});
