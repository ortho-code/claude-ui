import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as builtFiles from '../../../src/main/built-files';

const root = path.resolve(__dirname, '../../..');
const { scripts } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
/** What stands in `src/` at the place a built file has in `dist/`. */
const source = (file: string): string => file.replace(/\.js$/, '.ts');

describe('the built files', () => {
  it('the plugins the app ships are where the plugin build writes them', () => {
    const outdir = /--outdir=(\S+)/.exec(scripts['build:plugins'])?.[1];
    expect(outdir).toBeDefined();
    expect(path.relative(path.join(root, 'src'), builtFiles.bundledPluginsDir)).toBe(path.relative('dist', outdir!));
  });

  // The build lays out dist/ as src/ is, so each path leads to the source of the file it names while the module is loaded from src/.
  it.each(['mainFile', 'commandFile', 'pluginHostFile', 'preloadFile', 'mainWindowPage', 'pluginWindowPage', 'iconFile'] as const)('%s is there', (name) => {
    expect(existsSync(source(builtFiles[name]))).toBe(true);
  });
});
