import { describe, it, expect } from 'vitest';
import { checkKindPage } from '../../../../src/shared/plugins/kind-page';

describe('checkKindPage', () => {
  it('reads each list of hosts, an https origin or a path under one', () => {
    expect(checkKindPage({ scripts: ['https://unpkg.com', 'https://cdn.jsdelivr.net/npm/'], styles: ['https://styles.acme.test'], fonts: ['https://fonts.acme.test:8443'] }, 'kinds[0]')).toEqual({
      page: { scripts: ['https://unpkg.com', 'https://cdn.jsdelivr.net/npm/'], styles: ['https://styles.acme.test'], fonts: ['https://fonts.acme.test:8443'] },
      notes: [],
    });
  });

  it('declares no host for a page left out, and for one that is no object, saying so', () => {
    expect(checkKindPage(undefined, 'kinds[0]')).toEqual({ page: { scripts: [], styles: [], fonts: [] }, notes: [] });
    expect(checkKindPage(['https://unpkg.com'], 'kinds[0]')).toEqual({ page: { scripts: [], styles: [], fonts: [] }, notes: ['kinds[0].page is not an object; its pages load from no host.'] });
  });

  it('leaves out and notes an entry that is no https origin, a list that is no list, and a field it does not read', () => {
    const { page, notes } = checkKindPage({ scripts: ['http://plain.acme.test', 'https://*.acme.test', "https://acme.test 'unsafe-eval'", 'https://ok.acme.test'], styles: 'https://styles.acme.test', frames: [] }, 'kinds[0]');
    expect(page).toEqual({ scripts: ['https://ok.acme.test'], styles: [], fonts: [] });
    expect(notes).toEqual([
      'kinds[0].page.scripts: "http://plain.acme.test" is not an https origin or a path under one; it is left out.',
      'kinds[0].page.scripts: "https://*.acme.test" is not an https origin or a path under one; it is left out.',
      `kinds[0].page.scripts: "https://acme.test 'unsafe-eval'" is not an https origin or a path under one; it is left out.`,
      'kinds[0].page.styles is not a list; it is left out.',
      'kinds[0].page: frames is not a field this build reads; it is ignored.',
    ]);
  });
});
