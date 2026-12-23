import { describe, expect, it } from 'vitest';
import { FoundRepositories } from '../found-repositories';

const SITE = '/acme/site';
const PLUGIN = '/acme/site/wp-content/plugins/plugin';
const THEME = '/acme/site/wp-content/themes/theme';

/** A scan that answers each folder from `answers`, one answer per scan in turn, counting its scans; `gate` holds each scan until it is opened. */
function scanner(answers: string[][]) {
  let scans = 0;
  let open: () => void = () => undefined;
  let gate = Promise.resolve();
  return {
    scans: () => scans,
    hold: () => {
      gate = new Promise((resolve) => (open = resolve));
    },
    open: () => open(),
    scan: async (): Promise<string[]> => {
      const answer = answers[scans++] ?? [];
      await gate;
      return answer;
    },
  };
}

describe('FoundRepositories', () => {
  it('knows nothing of a folder before its first scan ends, and what that scan found after', async () => {
    const scan = scanner([[PLUGIN, THEME]]);
    const found = new FoundRepositories(scan.scan, () => undefined);
    expect(found.of(SITE)).toBeNull();
    await found.find(SITE);
    expect(found.of(SITE)).toEqual([PLUGIN, THEME]);
  });

  it('runs one scan of a folder at a time, an ask while it runs ending with it', async () => {
    const scan = scanner([[PLUGIN]]);
    scan.hold();
    const found = new FoundRepositories(scan.scan, () => undefined);
    const first = found.find(SITE);
    const second = found.find(SITE);
    scan.open();
    await Promise.all([first, second]);
    expect(scan.scans()).toBe(1);
    expect(found.of(SITE)).toEqual([PLUGIN]);
  });

  it('tells of a folder only when a scan found other repositories than before', async () => {
    const told: string[] = [];
    const found = new FoundRepositories(scanner([[PLUGIN], [PLUGIN], [PLUGIN, THEME]]).scan, (dir) => told.push(dir));
    await found.find(SITE);
    expect(told).toEqual([SITE]);
    await found.find(SITE);
    expect(told).toEqual([SITE]);
    await found.find(SITE);
    expect(told).toEqual([SITE, SITE]);
  });

  it('tells nothing of a first scan that found no repository, since the folder was read without any', async () => {
    const told: string[] = [];
    const found = new FoundRepositories(scanner([[]]).scan, (dir) => told.push(dir));
    await found.find(SITE);
    expect(found.of(SITE)).toEqual([]);
    expect(told).toEqual([]);
  });

  it('keeps what was found before when a scan fails', async () => {
    let fail = false;
    const found = new FoundRepositories(
      () => (fail ? Promise.reject(new Error('unreadable')) : Promise.resolve([PLUGIN])),
      () => undefined,
    );
    await found.find(SITE);
    fail = true;
    await found.find(SITE);
    expect(found.of(SITE)).toEqual([PLUGIN]);
  });
});
