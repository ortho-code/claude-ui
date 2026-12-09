import { describe, expect, it } from 'vitest';
import { readPlugin } from '../../packages/plugin-kit/src/testing';
import { TICKETS, TICKETS_DIR } from '../tickets';

// The plugin the app's own tests drive (test/tickets.ts) reads as the app reads a plugin, so what they check is what a real plugin of that shape gets.
describe('the tickets fixture', () => {
  it('reads with nothing left out or noted, its eight needs-you types placed and its view, which reads its own kind’s field, named after it', async () => {
    const plugin = await readPlugin(TICKETS_DIR);
    expect({ name: plugin.name, problems: plugin.problems, notes: plugin.notes }).toEqual({ name: TICKETS, problems: [], notes: [] });
    expect(plugin.types.map((type) => type.id).sort()).toEqual(['ticket.blocked', 'ticket.commented', 'ticket.done', 'ticket.dropped', 'ticket.failing', 'ticket.rejected', 'ticket.reopened', 'ticket.review']);
    expect(plugin.views.map((view) => view.id)).toEqual([`${TICKETS}/blocked`]);
  });
});
