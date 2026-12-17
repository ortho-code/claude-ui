import { describe, expect, it, vi } from 'vitest';
import { existsSync, promises as fs } from 'node:fs';
import * as path from 'node:path';
import { metaDir, readMetaFile, useMetaDir, writeMetaFile } from '../sessions/meta-fixture';

vi.mock('electron', async () => (await import('../sessions/meta-fixture')).electronStub);
// The plugins' data beside meta.json, in the test's own folder.
vi.mock('../../../../src/main/paths', async () => {
  const { metaDir: dir } = await import('../sessions/meta-fixture');
  return {
    get pluginDataDir(): string {
      return path.join(dir(), 'plugin-data');
    },
  };
});
vi.mock('../../../../src/main/logs/log', () => ({ log: () => {}, errorText: (error: unknown) => String(error) }));

const { moveEditorData } = await import('../../../../src/main/plugins/editor-move');

useMetaDir();

const PICKS = { view: 'split', ignoreWs: true, changesOnly: false };
const BASES = { '/repo': { project: 'upstream/main', branches: { feature: 'origin/main' } } };
const editorFile = (name: string): string => path.join(metaDir(), 'plugin-data', 'claude-ui', 'editor', name);
const readJson = async (file: string): Promise<unknown> => JSON.parse(await fs.readFile(file, 'utf8'));

describe("the Editor's picks, moved from meta.json", () => {
  it("are copied once into the Editor's data folder, and stay in meta.json as they were, the kept bases staying the app's", async () => {
    await writeMetaFile({ version: 3, ui: { editor: PICKS }, diffBases: BASES });
    await moveEditorData();
    expect(await readJson(editorFile('picks.json'))).toEqual(PICKS);
    expect(existsSync(editorFile('bases.json'))).toBe(false);
    const meta = await readMetaFile();
    expect((meta.ui as { editor: unknown }).editor).toEqual(PICKS);
    expect(meta.diffBases).toEqual(BASES);
    expect(meta.moved).toContain('editorData');
  });

  it("leave a file the Editor has written already as it is", async () => {
    await writeMetaFile({ version: 3, ui: { editor: PICKS }, diffBases: BASES });
    await fs.mkdir(path.dirname(editorFile('picks.json')), { recursive: true });
    await fs.writeFile(editorFile('picks.json'), JSON.stringify({ view: 'unified', ignoreWs: false, changesOnly: true }));
    await moveEditorData();
    expect(await readJson(editorFile('picks.json'))).toEqual({ view: 'unified', ignoreWs: false, changesOnly: true });
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3, ui: {}, diffBases: BASES });
    await moveEditorData();
    expect(existsSync(editorFile('picks.json'))).toBe(false);
    expect((await readMetaFile()).moved).toContain('editorData');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, ui: { editor: PICKS }, diffBases: BASES, moved: ['editorData'] });
    await moveEditorData();
    expect(existsSync(editorFile('picks.json'))).toBe(false);
  });
});
