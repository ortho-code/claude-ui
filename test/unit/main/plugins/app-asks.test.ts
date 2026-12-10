import { describe, expect, it, vi } from 'vitest';
import { useMetaDir } from '../sessions/meta-fixture';

vi.mock('electron', async () => (await import('../sessions/meta-fixture')).electronStub);

const { answerAsk } = await import('../../../../src/main/plugins/app-asks');

useMetaDir();

describe("main's answers to a plugin's main code", () => {
  it('keeps a base for a project and a branch, and reads them back for that project alone', async () => {
    await answerAsk('acme/diff', { method: 'bases.keep', args: ['/repo', null, 'v1'] });
    await answerAsk('acme/diff', { method: 'bases.keep', args: ['/repo', 'feature', 'v2'] });
    expect(await answerAsk('acme/diff', { method: 'bases.kept', args: ['/repo'] })).toEqual({ project: 'v1', branches: { feature: 'v2' } });
    expect(await answerAsk('acme/diff', { method: 'bases.kept', args: ['/other'] })).toEqual({ project: null, branches: {} });
  });

  it('refuses an ask it does not know, naming the plugin, and arguments of the wrong kind', async () => {
    await expect(answerAsk('acme/diff', { method: 'toString' as never, args: [] })).rejects.toThrow('acme/diff asked the app for toString');
    await expect(answerAsk('acme/diff', { method: 'bases.kept', args: [42] })).rejects.toThrow('repoRoot is not a path');
    await expect(answerAsk('acme/diff', { method: 'bases.keep', args: ['/repo', 7, 'v1'] })).rejects.toThrow('branch is neither text nor null');
  });
});
