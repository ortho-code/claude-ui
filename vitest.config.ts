import path from 'node:path';
import { defineConfig } from 'vitest/config';

// The unit tests, in test/unit mirroring src, each plugin's own in its folder's test/, and the rules every comment and doc keeps, in test/text.
// The window's checks under test/renderer are Playwright's, and vitest must not pick up their `*.spec.ts`.
export default defineConfig({
  // The plugin kit by its package name, as tsconfig.json's paths give it.
  resolve: {
    alias: [
      { find: /^@ortho-code\/claude-ui-plugin-kit$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/index.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/testing$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/testing/index.ts') },
      // The app's side of that part, which the kit declares.
      { find: /^#app\/files$/, replacement: path.resolve(import.meta.dirname, 'test/app-files.ts') },
      { find: /^#app\/testing$/, replacement: path.resolve(import.meta.dirname, 'test/plugin-kit/testing/index.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/app$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/app/index.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/app\/helpers$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/app/helpers/index.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/app\/helpers\/experimental$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/app/helpers/experimental.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/main$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/main/index.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/main\/experimental$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/main/experimental.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/internal$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/main/internal.ts') },
      { find: /^@ortho-code\/claude-ui-plugin-kit\/internal\/shared$/, replacement: path.resolve(import.meta.dirname, 'packages/plugin-kit/src/internal.ts') },
    ],
  },
  test: { include: ['test/unit/**/*.test.ts', 'bundled/plugins/*/*/test/**/*.test.ts', 'test/text/**/*.test.ts'], setupFiles: ['test/git-env.ts', 'test/kinds.ts'] },
});
