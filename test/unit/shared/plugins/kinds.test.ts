import { describe, expect, it } from 'vitest';
import { pluginKind } from '../../../../src/shared/plugins/kinds';
import type { KindManifest } from '../../../../src/shared/plugins/contract';

const manifest = (more: Partial<KindManifest>): KindManifest => ({ id: 'todo', icon: 'check', one: 'item', many: 'items', how: 'here', menu: 'Items', has: null, pill: null, inTooltip: false, settles: null, ...more });

describe('a plugin’s kind of link as every process knows it', () => {
  it('gives `has:` its words and Ready to finish its settling where the manifest names them', () => {
    expect(pluginKind(manifest({ has: 'has a todo item', settles: 'every todo item it names is done' }))).toEqual({ id: 'todo', has: { words: 'has a todo item' }, settles: 'every todo item it names is done', fields: [] });
  });

  it('leaves `has:` without it, and its links out of Ready to finish, where the manifest says null', () => {
    const kind = pluginKind(manifest({}));
    expect(kind.has).toBeNull();
    expect(kind).not.toHaveProperty('settles');
  });
});
