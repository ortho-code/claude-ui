import { ipcMain } from 'electron';
import type { DiffQuestion } from '../../shared/diff/types';
import { resolveRepo } from '../sessions/repo';
import { keepBase, keptBases } from '../sessions/diff-bases';
import { baseCount, baseLayers, branchOf, candidates, keepBasesFrom } from './bases';
import { nestedRepositories } from './nested';
import { summaryRead } from './read';
import { findTranscript } from '../sessions/sessions';
import { touchedFiles } from '../sessions/touched';

/** Keep `ref` as the base of the project `dir` is in, or of the branch it has out, or clear it with `null`; a detached checkout has no branch to keep one for. */
async function setDiffBase(dir: string, scope: 'branch' | 'project', ref: string | null): Promise<void> {
  const [{ repoRoot }, branch] = await Promise.all([resolveRepo(dir), branchOf(dir)]);
  if (scope === 'branch' && branch === null) throw new Error('This checkout has no branch out, so a base cannot be kept for it.');
  await keepBase(repoRoot, scope === 'branch' ? branch : null, ref);
}

export function registerDiffIpc(): void {
  keepBasesFrom(keptBases);
  ipcMain.handle('diff:summary', (_event, dir: string, question: DiffQuestion) => summaryRead(dir, question));
  ipcMain.handle('diff:nested', (_event, dir: string) => nestedRepositories(dir));
  ipcMain.handle('diff:sessionTouched', async (_event, session: string) => {
    const transcript = await findTranscript(session);
    return transcript ? touchedFiles(transcript) : [];
  });
  ipcMain.handle('diff:baseCandidates', (_event, dir: string) => candidates(dir));
  ipcMain.handle('diff:baseCount', (_event, dir: string, ref: string) => baseCount(dir, ref));
  ipcMain.handle('diff:baseLayers', (_event, dir: string) => baseLayers(dir));
  ipcMain.handle('meta:setDiffBase', (_event, dir: string, scope: 'branch' | 'project', ref: string | null) => setDiffBase(dir, scope, ref));
}
