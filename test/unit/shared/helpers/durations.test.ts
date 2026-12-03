import { describe, it, expect } from 'vitest';
import { durationLabel, parseDuration } from '../../../../src/shared/helpers/durations';

describe('parseDuration', () => {
  it.each([
    ['30s', 30_000],
    ['5m', 300_000],
    ['1h', 3_600_000],
  ])('reads %s as %i ms', (value, ms) => expect(parseDuration(value)).toBe(ms));

  it.each(['5', '5 m', '1.5m', '0s', '-5m', '5d', 'm'])('refuses %j', (value) => expect(parseDuration(value)).toBeNull());
});

describe('durationLabel', () => {
  it.each([
    [10_000, '10s'],
    [90_000, '90s'],
    [300_000, '5m'],
    [7_200_000, '2h'],
  ])('writes %i ms as %s', (ms, label) => expect(durationLabel(ms)).toBe(label));
});
