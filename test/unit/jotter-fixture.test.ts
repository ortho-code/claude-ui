import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { readPlugin } from '../../packages/plugin-kit/src/testing';
import { sessionFields } from '../../src/shared/plugins/session-fields';

const JOTTER_DIR = fileURLToPath(new URL('../fixtures/plugins/acme/jotter', import.meta.url));

// The fixture plugin the window's checks drive a plugin's part beside each session through reads as the app reads a plugin.
describe('the jotter fixture', () => {
  it("reads with nothing left out or noted, its view reading its own session field and hiding its own mark, which are registered for that check alone", async () => {
    const plugin = await readPlugin(JOTTER_DIR);
    expect({ problems: plugin.problems, notes: plugin.notes }).toEqual({ problems: [], notes: [] });
    expect(plugin.views.map((view) => view.id)).toEqual(['acme/jotter/jotted']);
    expect(sessionFields()).toEqual([]);
  });
});
