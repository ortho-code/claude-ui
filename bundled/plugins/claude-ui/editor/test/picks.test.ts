import { describe, expect, it } from 'vitest';
import { DEFAULT_PICKS, editorUiOf } from '../picks';

describe("the Editor's kept picks", () => {
  it('start drawing a diff Fit, whole and with whitespace', () => {
    expect(editorUiOf(undefined)).toEqual({ view: 'fit', ignoreWs: false, changesOnly: false });
    expect(DEFAULT_PICKS).toEqual({ view: 'fit', ignoreWs: false, changesOnly: false });
  });

  it('give each field that is missing or of the wrong kind its default, keeping the rest, and drop docked, which an older build kept', () => {
    expect(editorUiOf({ docked: true, view: 'sideways', ignoreWs: 'yes', changesOnly: true })).toEqual({ view: 'fit', ignoreWs: false, changesOnly: true });
    expect(editorUiOf('docked')).toEqual({ view: 'fit', ignoreWs: false, changesOnly: false });
  });
});
