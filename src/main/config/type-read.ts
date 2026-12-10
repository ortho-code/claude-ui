import * as path from 'node:path';
import type { TypeReport } from '../../shared/panels';
import { readJsoncFile } from './jsonc';

/** The file a panel type's folder declares it in. */
export const MANIFEST_FILE = 'panel.json';

/** The type in `dir`, named `name`: its manifest read as it is. */
export async function readType(name: string, dir: string): Promise<TypeReport> {
  return { name, dir, ...(await readJsoncFile(path.join(dir, MANIFEST_FILE))) };
}
