import { describe, it, expect } from 'vitest';

import { movedProject, moveTarget, seededOrder } from '../../../../src/shared/sessions/grouping';

// Main's own tests (test/unit/main/sessions/groups.test.ts) hold what meta.json ends up with; these hold what the window's checks rely on too: a new value every time something changes, the given one untouched.
describe('moveTarget', () => {
  it('lands a move, and answers null for one that falls off an end or goes nowhere', () => {
    expect(moveTarget(2, 3, 'top')).toBe(0);
    expect(moveTarget(1, 3, 'bottom')).toBe(3);
    expect(moveTarget(1, 3, 'up')).toBe(0);
    expect(moveTarget(1, 3, 'down')).toBe(2);
    expect(moveTarget(0, 3, 'up')).toBeNull();
    expect(moveTarget(3, 3, 'down')).toBeNull();
    expect(moveTarget(0, 3, 'top')).toBeNull();
  });
});

describe('seededOrder', () => {
  it('starts the order from the roots as given, puts unseen roots in front, and answers null when every root has a slot', () => {
    expect(seededOrder([], ['/c', '/a'])).toEqual(['/c', '/a']);
    const order = ['/a', '/b'];
    expect(seededOrder(order, ['/a', '/new', '/b', '/newer'])).toEqual(['/new', '/newer', '/a', '/b']);
    expect(seededOrder(order, ['/b'])).toBeNull();
    expect(seededOrder([], [])).toBeNull();
    expect(order).toEqual(['/a', '/b']);
  });
});

describe('movedProject', () => {
  it('moves a project, and answers null for an unknown root or a move that goes nowhere', () => {
    const order = ['/a', '/b', '/c'];
    expect(movedProject(order, '/c', 'top', order)).toEqual(['/c', '/a', '/b']);
    expect(movedProject(order, '/a', 'down', order)).toEqual(['/b', '/a', '/c']);
    expect(movedProject(order, '/x', 'top', order)).toBeNull();
    expect(movedProject(order, '/a', 'up', order)).toBeNull();
    expect(order).toEqual(['/a', '/b', '/c']);
  });

  it('moves past the next project shown, stepping over the ones not shown, which keep their slots', () => {
    // /x and /y are shown nowhere, such as a project whose sessions were all deleted and one whose sessions are being deleted.
    const order = ['/a', '/x', '/b', '/y', '/c'];
    const shown = ['/a', '/b', '/c'];
    expect(movedProject(order, '/a', 'down', shown)).toEqual(['/x', '/b', '/a', '/y', '/c']);
    expect(movedProject(order, '/c', 'up', shown)).toEqual(['/a', '/x', '/c', '/b', '/y']);
    expect(movedProject(order, '/b', 'top', shown)).toEqual(['/b', '/a', '/x', '/y', '/c']);
    expect(movedProject(order, '/b', 'bottom', shown)).toEqual(['/a', '/x', '/y', '/c', '/b']);
  });

  it('answers null for a move toward an end that only projects not shown are past', () => {
    const order = ['/x', '/a', '/b', '/y'];
    const shown = ['/a', '/b'];
    expect(movedProject(order, '/a', 'up', shown)).toBeNull();
    expect(movedProject(order, '/a', 'top', shown)).toBeNull();
    expect(movedProject(order, '/b', 'down', shown)).toBeNull();
    expect(movedProject(order, '/b', 'bottom', shown)).toBeNull();
  });
});
