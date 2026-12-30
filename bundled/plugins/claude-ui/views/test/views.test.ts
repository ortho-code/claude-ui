import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';

let plugin: PluginRead;
beforeAll(async () => {
  // With the pins and set-aside plugins the app ships beside it: Unfinished floats the pinned sessions, Now's Not now lists those set aside, and Now's sections hide the star and the bookmark.
  const beside = await Promise.all(['pins', 'set-aside'].map((name) => readPlugin(path.resolve(__dirname, '../..', name))));
  plugin = await readPlugin(path.resolve(__dirname, '..'), beside);
});

describe('the views plugin', () => {
  it('reads without a mistake, its views in the order its manifest lists them, each named after the plugin', () => {
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
    expect(plugin.views.map((view) => view.id)).toEqual(['claude-ui/views/unfinished', 'claude-ui/views/recent', 'claude-ui/views/finished', 'claude-ui/views/now']);
  });

  it('counts Now by its Needs you section', () => {
    const now = plugin.views.find((view) => view.id === 'claude-ui/views/now')!;
    expect(now.sections?.filter((section) => section.counts === true).map((section) => section.id)).toEqual(['needs-you']);
  });
});
