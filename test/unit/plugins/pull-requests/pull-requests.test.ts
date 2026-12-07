import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readJsonc } from '../../../../src/main/config/jsonc';
import { pluginTypes } from '../../../../src/shared/status/needs-you';
import { bundledNeedsYou } from '../../../renderer/support/needs-you';
import { PULL_REQUESTS_PLUGIN_DIR, pullRequestsManifest } from '../../../plugins';
import { PR_AS_RULES } from '../../renderer/links/pr-rules';

// The pull-requests plugin against the app's own PR code, which it is to take over: what it declares has to be what the app does today, for as long as both exist.

/** The files of a `needs-you/` folder, as main reads them. */
const typeFiles = (dir: string): { name: string; json: unknown }[] =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.jsonc'))
    .sort()
    .map((name) => {
      const read = readJsonc(readFileSync(path.join(dir, name), 'utf8'));
      if (!read.ok) throw new Error(`${name}: ${read.error}`);
      return { name, json: read.json };
    });

describe('the pull-requests plugin, against the app’s own PRs', () => {
  it('ships the nine PR needs-you types the app ships, field for field', () => {
    const app = bundledNeedsYou();
    const { types, problems } = pluginTypes(typeFiles(path.join(PULL_REQUESTS_PLUGIN_DIR, 'needs-you')), {
      kinds: ['pr'],
      rolesOf: () => ['own', 'reviewing', 'other'],
      categories: new Set(app.categories.map((category) => category.id)),
      taken: new Set(),
    });
    expect(problems).toEqual([]);
    expect(types).toEqual(app.types.filter((type) => type.of === 'pr'));
  });

  it('declares the roles, the states, the rules and whom a PR waits on that colour a PR as the app does', () => {
    const pr = pullRequestsManifest.links.kinds.find((kind) => kind.id === 'pr')!;
    expect(pr.roles.map((role) => role.value)).toEqual(PR_AS_RULES.roles.map((role) => role.value));
    expect(pr.fields.find((field) => field.name === 'state')!.values.map((value) => value.value).sort()).toEqual(PR_AS_RULES.fields[0].values.map((value) => value.value).sort());
    expect(pr.standing).toEqual(PR_AS_RULES.standing);
    expect(pr.waitsOn).toEqual(PR_AS_RULES.waitsOn);
  });
});
