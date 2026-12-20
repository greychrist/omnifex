import { describe, it, expect } from 'vitest';
import { buildPricingTable } from '../pricingTable';
import type { ModelPricingInput, ModelPricingRow } from '../pricing';

const shipped: ModelPricingInput[] = [
  { pattern: 'fable-5-2', effectiveFrom: '2024-01-01', inputPerM: 8, outputPerM: 40, cacheReadPerM: 0.2, label: 'Fable 5.2' },
  { pattern: 'fable', effectiveFrom: '2024-01-01', inputPerM: 10, outputPerM: 50, contextWindow: 1_000_000 },
  { pattern: 'sonnet-5-5', effectiveFrom: '2026-10-09', cacheReadPerM: 0.1, label: 'Sonnet 5.5' },
  { pattern: 'sonnet-5', effectiveFrom: '2024-01-01', inputPerM: 2, outputPerM: 10, contextWindow: 1_000_000 },
];
const yours: ModelPricingRow[] = [
  { id: 7, pattern: 'fable-5-2', effectiveFrom: '1970-01-01', contextWindow: 200_000, updatedAt: 'now' },
];

describe('buildPricingTable', () => {
  it('lists your rows first, then every built-in row', () => {
    const rows = buildPricingTable(yours, shipped);
    expect(rows.map((r) => `${r.source}:${r.pattern}`)).toEqual([
      'yours:fable-5-2', 'built-in:fable-5-2', 'built-in:fable', 'built-in:sonnet-5-5', 'built-in:sonnet-5',
    ]);
    expect(rows[0].id).toBe(7);
  });

  it('marks what a row sets itself apart from what it inherits from a shorter pattern', () => {
    const sonnet55 = buildPricingTable([], shipped).find((r) => r.pattern === 'sonnet-5-5')!;
    expect(sonnet55.cells.cacheReadPerM).toEqual({ value: 0.1, own: true });
    expect(sonnet55.cells.inputPerM).toEqual({ value: 2, own: false });
    expect(sonnet55.contextWindow).toEqual({ value: 1_000_000, own: false });
    expect(sonnet55.label).toBe('Sonnet 5.5');
  });

  it('derives unset cache rates from the input rate and the cache multipliers', () => {
    const fable52 = buildPricingTable([], shipped).find((r) => r.pattern === 'fable-5-2')!;
    expect(fable52.cells.cacheWrite5mPerM).toEqual({ value: 10, own: false });
    expect(fable52.cells.cacheWrite1hPerM).toEqual({ value: 16, own: false });
  });

  it('resolves your row over the built-in rates it does not restate', () => {
    const mine = buildPricingTable(yours, shipped)[0];
    expect(mine.contextWindow).toEqual({ value: 200_000, own: true });
    expect(mine.cells.inputPerM).toEqual({ value: 8, own: false });
    expect(mine.label).toBe('Fable 5.2');
  });

  it('leaves a field nobody sets empty', () => {
    const fable = buildPricingTable([], shipped).find((r) => r.pattern === 'fable')!;
    expect(fable.cells.fastInputPerM).toEqual({ value: undefined, own: false });
  });
});
