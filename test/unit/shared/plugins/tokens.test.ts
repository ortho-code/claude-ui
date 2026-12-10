import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_TOKENS } from '../../../../src/shared/plugins/tokens';

const root = path.resolve(__dirname, '../../../..');
const read = (file: string): string => readFileSync(path.join(root, file), 'utf8');

/** The custom properties a stylesheet's `:root` rule declares, in order. */
function declared(css: string): string[] {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  return [...block.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((match) => match[1]);
}

describe('the app’s tokens', () => {
  it('are every custom property on the root of base.css and ui/syntax.css, and no other', () => {
    expect([...APP_TOKENS].sort()).toEqual([...declared(read('src/renderer/base.css')), ...declared(read('src/renderer/ui/syntax.css'))].sort());
  });

  it('are each named in the plugin contract’s document', () => {
    const doc = read('docs/plugins.md');
    const section = doc.slice(doc.indexOf('### The app’s tokens'), doc.indexOf('\n## ', doc.indexOf('### The app’s tokens')));
    expect(APP_TOKENS.filter((token) => !section.includes(`\`${token}\``))).toEqual([]);
  });
});
