import { defineConfig } from '@playwright/test';

export default defineConfig({ testDir: 'test/window', reporter: 'list', use: { browserName: 'chromium' } });
