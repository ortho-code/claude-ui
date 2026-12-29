import { describe, expect, it } from 'vitest';
import { ClaudeSelection } from '../../../../src/main/pty/claude-selection';

const press = (x: number, y: number, button = 0): string => `\x1b[<${button};${x};${y}M`;
const release = (x: number, y: number, button = 0): string => `\x1b[<${button};${x};${y}m`;
const DRAG = [press(3, 3), press(9, 3, 32), release(9, 3)];

/** Whether something is selected after `inputs`, each sent `gap` ms after the one before. */
function selectedAfter(inputs: string[], gap = 50): boolean {
  const selection = new ClaudeSelection();
  inputs.forEach((data, at) => selection.sent(data, at * gap));
  return selection.stands;
}

describe('what stands selected in claude', () => {
  it.each([
    ['a drag', DRAG],
    ['a drag sent as one piece', [DRAG.join('')]],
    ['a double click', [press(5, 5), release(5, 5), press(5, 5), release(5, 5)]],
  ])('is something after %s', (_what, inputs) => {
    expect(selectedAfter(inputs)).toBe(true);
  });

  it.each([
    ['nothing sent', []],
    ['one click', [press(5, 5), release(5, 5)]],
    ['two clicks in different places', [press(5, 5), release(5, 5), press(40, 9), release(40, 9)]],
    ['the pointer moving with no button held', [press(5, 5, 35), press(9, 5, 35)]],
    ['a drag with the right button', [press(3, 3, 2), press(9, 3, 34), release(9, 3, 2)]],
  ])('is nothing after %s', (_what, inputs) => {
    expect(selectedAfter(inputs)).toBe(false);
  });

  it('is nothing after two clicks too far apart to be a double one', () => {
    expect(selectedAfter([press(5, 5), release(5, 5), press(5, 5), release(5, 5)], 1000)).toBe(false);
  });

  it.each([
    ['a click', [press(40, 20), release(40, 20)]],
    ['a right click', [press(40, 20, 2), release(40, 20, 2)]],
    ['a typed letter', ['a']],
    ['a Ctrl-C', ['\x03']],
    ['an arrow', ['\x1b[D']],
    ['a paste', ['\x1b[200~x\x1b[201~']],
  ])('goes with %s', (_what, inputs) => {
    expect(selectedAfter([...DRAG, ...inputs])).toBe(false);
  });

  it.each([
    ['the wheel', [press(30, 10, 64), press(30, 10, 65)]],
    ['the pointer moving', [press(40, 12, 35)]],
    ['the terminal losing and getting the focus', ['\x1b[O', '\x1b[I']],
    ['Esc', ['\x1b']],
    ['the terminal answering what claude asked it', ['\x1b[?1;2c', '\x1b[12;1R']],
  ])('stays through %s', (_what, inputs) => {
    expect(selectedAfter([...DRAG, ...inputs])).toBe(true);
  });
});
