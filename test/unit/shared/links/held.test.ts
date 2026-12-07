import { describe, expect, it } from 'vitest';
import { heldLinksOf, withHeldLink } from '../../../../src/shared/links/held';

const ticket = { kind: 'ticket', url: 'https://tracker.example/T-1' };

describe('held links', () => {
  it('add a link to a session once, in the order held, and nothing for an empty id or a link that is no kind and http address', () => {
    const once = withHeldLink({}, 's', ticket);
    expect(withHeldLink(once, 's', { kind: 'ticket', url: 'https://tracker.example/T-2' })).toEqual({ s: [ticket, { kind: 'ticket', url: 'https://tracker.example/T-2' }] });
    expect(withHeldLink(once, 's', ticket)).toEqual(once);
    expect(withHeldLink({}, '', ticket)).toEqual({});
    expect(withHeldLink({}, 's', { kind: 'ticket', url: 'tracker:T-1' })).toEqual({});
    expect(withHeldLink({}, 's', { kind: '', url: ticket.url })).toEqual({});
  });

  it('are read back keeping only the links that are links, a session left with none dropped', () => {
    expect(heldLinksOf({ a: [ticket, { kind: 'ticket' }, 'x'], b: [{ url: 'https://x' }], c: 'no' })).toEqual({ a: [ticket] });
    expect(heldLinksOf(undefined)).toEqual({});
    expect(heldLinksOf([ticket])).toEqual({});
  });
});
