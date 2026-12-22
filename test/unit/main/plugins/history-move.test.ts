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

const { moveHistoryPins } = await import('../../../../src/main/plugins/history-move');

useMetaDir();

const PINS = { u1: { kind: 'request', session: 's1', text: 'why does the sniff not fire?', time: '2026-09-29T10:00:00Z', pinnedAt: 5 } };
const pinsFile = (): string => path.join(metaDir(), 'plugin-data', 'claude-ui', 'history', 'pins.json');
const readJson = async (file: string): Promise<unknown> => JSON.parse(await fs.readFile(file, 'utf8'));

describe("the history's pins, moved from meta.json", () => {
  it("are copied once into the history's data folder as they were kept, and stay in meta.json as they were", async () => {
    await writeMetaFile({ version: 3, historyPins: PINS });
    await moveHistoryPins();
    expect(await readJson(pinsFile())).toEqual(PINS);
    const meta = await readMetaFile();
    expect(meta.historyPins).toEqual(PINS);
    expect(meta.moved).toContain('historyPins');
  });

  it('are read under their old name, from before a reply could be pinned', async () => {
    await writeMetaFile({ version: 3, requestPins: PINS });
    await moveHistoryPins();
    expect(await readJson(pinsFile())).toEqual(PINS);
  });

  it('leave a file the history has written already as it is', async () => {
    await writeMetaFile({ version: 3, historyPins: PINS });
    await fs.mkdir(path.dirname(pinsFile()), { recursive: true });
    await fs.writeFile(pinsFile(), JSON.stringify({}));
    await moveHistoryPins();
    expect(await readJson(pinsFile())).toEqual({});
    expect((await readMetaFile()).moved).toContain('historyPins');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await moveHistoryPins();
    expect(existsSync(pinsFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('historyPins');
  });

  it('are moved once: pins meta.json gains after the move are not copied', async () => {
    await writeMetaFile({ version: 3, moved: ['historyPins'], historyPins: PINS });
    await moveHistoryPins();
    expect(existsSync(pinsFile())).toBe(false);
  });
});
