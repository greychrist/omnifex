import { describe, it, expect } from 'vitest';
import { formatTokenCount, parseTokenCount } from '../tokenCount';

describe('parseTokenCount', () => {
  it.each([
    ['300000', 300_000],
    ['300,000', 300_000],
    ['300 000', 300_000],
    ['300k', 300_000],
    ['300K', 300_000],
    ['1.5m', 1_500_000],
    ['1M', 1_000_000],
    [' 50k ', 50_000],
  ])('reads %j as %d', (text, expected) => {
    expect(parseTokenCount(text)).toBe(expected);
  });

  it.each(['', 'lots', '-5', '1.2.3k', 'k'])('rejects %j', (text) => {
    expect(parseTokenCount(text)).toBeNull();
  });
});

describe('formatTokenCount', () => {
  it('groups thousands so a six-digit budget reads at a glance', () => {
    expect(formatTokenCount(300_000)).toBe('300,000');
    expect(formatTokenCount(950)).toBe('950');
  });
});
