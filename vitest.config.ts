import { defineConfig } from 'vitest/config';

// The unit tests, in test/unit mirroring src, each plugin's own in its folder's test/, and the rules every comment and doc keeps, in test/text.
// The window's checks under test/renderer are Playwright's, and vitest must not pick up their `*.spec.ts`.
export default defineConfig({
  test: { include: ['test/unit/**/*.test.ts', 'bundled/plugins/*/*/test/**/*.test.ts', 'test/text/**/*.test.ts'], setupFiles: ['test/git-env.ts', 'test/kinds.ts'] },
});
