import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import * as path from 'node:path';

import { bundledPluginsDir } from '../../../../src/main/plugins/manifests';

describe('bundledPluginsDir', () => {
  it('is the folder beside main’s that holds the plugins the app ships, as the build lays out src/ in dist/', () => {
    expect(existsSync(path.join(bundledPluginsDir, 'artifacts', 'plugin.json'))).toBe(true);
  });
});
