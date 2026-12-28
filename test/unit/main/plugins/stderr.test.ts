import { describe, expect, it } from 'vitest';
import { stderrLines } from '../../../../src/main/plugins/stderr';
import { LINE_MAX } from '../../../../src/shared/helpers/log';

describe('stderrLines', () => {
  it('cuts a line longer than the log takes, so one line cannot fill it', () => {
    expect(stderrLines(`${'x'.repeat(LINE_MAX + 50)}\nnext`)).toEqual(['x'.repeat(LINE_MAX), 'next']);
  });

  it('keeps 50 lines whole, and says one was left out of 51', () => {
    const lines = Array.from({ length: 51 }, (_, at) => `line ${at + 1}`);
    expect(stderrLines(lines.slice(1).join('\n'))).toEqual(lines.slice(1));
    expect(stderrLines(lines.join('\n'))).toEqual(['1 earlier line on stderr left out', ...lines.slice(1)]);
  });
});
