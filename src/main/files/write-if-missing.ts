import { promises as fs } from 'node:fs';

/** Write `value` to `file` as JSON where no file is there yet, a file there already left as it is; answers whether it wrote. */
export async function writeIfMissing(file: string, value: unknown): Promise<boolean> {
  try {
    await fs.writeFile(file, JSON.stringify(value), { flag: 'wx' });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  }
}
