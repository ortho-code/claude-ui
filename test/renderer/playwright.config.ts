import { defineConfig } from '@playwright/test';

// One zone wherever the checks run, since a day is the local day: without it, a fixture's "today" at 09:00Z with the clock at 12:00Z fell on two days in Auckland and Honolulu.
// The checks' own code takes it too, so a date a check builds is in the zone the page reads it in; the workers inherit it from here.
// Not UTC, where local time and UTC are the same and a rule that reads one for the other could never show.
const TIME_ZONE = 'Europe/Amsterdam';
process.env.TZ = TIME_ZONE;

// The window's own checks: the built renderer in a headless Chromium, with a typed stand-in for the main process (support/harness.ts).
// Run by `npm run test:renderer`, which builds first.
// Filed as the renderer is: a panel type's checks under panels/types/<type>/, the layout tree's under panels/layout/, anything else by its own name.
export default defineConfig({
  // The app's own checks, and each shipped plugin's in its folder's test/window/, which the plugin kit's window part runs on the same harness; `--project` runs one.
  projects: [
    { name: 'app', testDir: '.', testMatch: '**/*.spec.ts' },
    { name: 'plugins', testDir: '../../bundled/plugins', testMatch: '*/*/test/window/**/*.spec.ts' },
  ],
  // At the repo root and gitignored, not under dist/, which electron-builder packs.
  outputDir: '../../test-results',
  forbidOnly: process.env.CI !== undefined,
  // Each check, not each file, goes to whichever worker is free, since every check opens a page of its own and leans on no check before it.
  // Handed out by file, the files' uneven lengths left workers ready: 84s where this takes 68s, on 12 workers (measured 2026-10-21).
  fullyParallel: true,
  // On CI a worker per CPU, where Playwright's default is half of them: a runner has 4 and does nothing else meanwhile.
  // Elsewhere half, so a machine running them keeps room for what else it runs.
  workers: process.env.CI !== undefined ? '100%' : '50%',
  // None: a check that passes on a second try is a flake, and a gate that retries it away teaches everybody to ignore it.
  retries: 0,
  reporter: process.env.CI !== undefined ? [['list'], ['github']] : 'list',
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    timezoneId: TIME_ZONE,
    // One language wherever the checks run: while the settings name none, the window writes moments and starts a calendar's weeks in the system's language, which differs between machines.
    // Dutch rather than English, so a date that does not follow the language, written in the app's own English words, shows in every check that reads one.
    locale: 'nl-NL',
    trace: 'retain-on-failure',
  },
});
