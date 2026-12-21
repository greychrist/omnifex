import { describe, it, expect } from 'vitest';
import { modelColor } from '../costChartPalette';
import { resolveRates, resolvePricing, computeMessageCost, totalInputTokens, resolveContextWindow } from '../pricing';

const MTOK = 1_000_000;

/** Dollars per MTok, recovered from the per-token rate. */
const perM = (rate: number) => Math.round(rate * MTOK * 100) / 100;

describe('resolveRates — Opus 5', () => {
  it('prices claude-opus-5 at $5/$25, not the legacy opus catch-all', () => {
    const { rates, estimated } = resolveRates('claude-opus-5');
    expect(perM(rates.input)).toBe(5);
    expect(perM(rates.output)).toBe(25);
    expect(estimated).toBe(false);
  });

  it('still matches with the UI [1m] suffix and a dated id', () => {
    expect(perM(resolveRates('opus-5[1m]').rates.input)).toBe(5);
    expect(perM(resolveRates('claude-opus-5-20260715').rates.input)).toBe(5);
  });

  it('does not swallow the older opus-4-x ids', () => {
    for (const id of ['claude-opus-4-5', 'claude-opus-4-6', 'claude-opus-4-7', 'claude-opus-4-8']) {
      expect(perM(resolveRates(id).rates.input)).toBe(5);
      expect(perM(resolveRates(id).rates.output)).toBe(25);
    }
  });

  it('leaves the legacy catch-all in place for genuinely old opus ids', () => {
    const { rates } = resolveRates('claude-3-opus-20240229');
    expect(perM(rates.input)).toBe(15);
    expect(perM(rates.output)).toBe(75);
  });
});

describe('resolveRates — fast mode', () => {
  it('prices Opus 5 fast mode at $10/$50', () => {
    const { rates } = resolveRates('claude-opus-5', undefined, { speed: 'fast' });
    expect(perM(rates.input)).toBe(10);
    expect(perM(rates.output)).toBe(50);
  });

  it('prices Opus 4.8 fast mode at $10/$50', () => {
    const { rates } = resolveRates('claude-opus-4-8', undefined, { speed: 'fast' });
    expect(perM(rates.input)).toBe(10);
    expect(perM(rates.output)).toBe(50);
  });

  it('ignores speed on a model with no fast-mode rate rather than inventing one', () => {
    // Fast mode is Opus 5 / Opus 4.8 only; 4.7's was removed upstream.
    const { rates } = resolveRates('claude-opus-4-7', undefined, { speed: 'fast' });
    expect(perM(rates.input)).toBe(5);
    expect(perM(rates.output)).toBe(25);
  });

  it('leaves standard speed alone', () => {
    const { rates } = resolveRates('claude-opus-5', undefined, { speed: 'standard' });
    expect(perM(rates.input)).toBe(5);
  });

  it('derives cache rates from the fast input rate', () => {
    const { rates } = resolveRates('claude-opus-5', undefined, { speed: 'fast' });
    expect(perM(rates.cacheRead)).toBe(1);       // 0.1x
    expect(perM(rates.cacheWrite5m)).toBe(12.5); // 1.25x
    expect(perM(rates.cacheWrite1h)).toBe(20);   // 2x
  });
});

describe('computeMessageCost', () => {
  it('reads speed off the usage block', () => {
    const usage = { input_tokens: 1_000_000, output_tokens: 0 };
    expect(computeMessageCost('claude-opus-5', usage).usd).toBeCloseTo(5, 6);
    expect(
      computeMessageCost('claude-opus-5', { ...usage, speed: 'fast' }).usd,
    ).toBeCloseTo(10, 6);
  });

  it('charges a realistic warm Opus 5 turn at the corrected rate', () => {
    // 480k cached read + 2k output — the shape of a long warm session.
    const cost = computeMessageCost('claude-opus-5', {
      input_tokens: 2,
      output_tokens: 2_000,
      cache_read_input_tokens: 480_000,
    });
    // cache read at 0.1 x $5 = $0.50/MTok  ->  480k = $0.24
    expect(cost.cacheReadUsd).toBeCloseTo(0.24, 6);
    expect(cost.outputUsd).toBeCloseTo(0.05, 6);
  });

  it('lets an explicit override win over the fast-mode rate', () => {
    const cost = computeMessageCost(
      'claude-opus-5',
      { input_tokens: 1_000_000, speed: 'fast' },
      [{ pattern: 'opus-5', effectiveFrom: '1970-01-01', inputPerM: 1 }],
    );
    expect(cost.usd).toBeCloseTo(1, 6);
    expect(cost.estimated).toBe(false);
  });
});

describe('totalInputTokens', () => {
  it('sums the three fields the API splits input across', () => {
    // Real payload shape from a live transcript: with prompt caching on, the
    // bare `input_tokens` field counts only the uncached remainder.
    expect(
      totalInputTokens({
        input_tokens: 2,
        cache_read_input_tokens: 20496,
        cache_creation_input_tokens: 24937,
        output_tokens: 644,
      }),
    ).toBe(45435);
  });

  it('excludes output', () => {
    expect(totalInputTokens({ input_tokens: 10, output_tokens: 9999 })).toBe(10);
  });

  it('treats missing fields as zero', () => {
    expect(totalInputTokens({})).toBe(0);
    expect(totalInputTokens({ cache_read_input_tokens: 5 })).toBe(5);
  });
});

describe('resolveRates — Fable 5.1', () => {
  // Fable 5.1 (2.1.257): $10/$50, but cache reads are $0.25/MTok, not 0.1x input.
  it('prices claude-fable-5-1 cache reads at $0.25/MTok, not 0.1x input', () => {
    const { rates, estimated } = resolveRates('claude-fable-5-1');
    expect(perM(rates.input)).toBe(10);
    expect(perM(rates.output)).toBe(50);
    expect(perM(rates.cacheRead)).toBe(0.25);
    expect(estimated).toBe(false);
  });

  it('leaves Fable 5 on the standard 0.1x cache-read multiplier', () => {
    const { rates } = resolveRates('claude-fable-5');
    expect(perM(rates.input)).toBe(10);
    expect(perM(rates.cacheRead)).toBe(1);
  });

  it('keeps the standard cache-write multipliers on Fable 5.1', () => {
    const { rates } = resolveRates('claude-fable-5-1');
    expect(perM(rates.cacheWrite5m)).toBe(12.5);
    expect(perM(rates.cacheWrite1h)).toBe(20);
  });

  it('matches the [1m] suffix and a dated id', () => {
    expect(perM(resolveRates('claude-fable-5-1[1m]').rates.cacheRead)).toBe(0.25);
    expect(perM(resolveRates('claude-fable-5-1-20260901').rates.cacheRead)).toBe(0.25);
  });
});

describe('resolveRates — Fable 5.2', () => {
  // Fable 5.2 (2.1.321): $8/$40 with $0.20/MTok reads; without its own row it
  // substring-matches `fable-5`.
  it('prices claude-fable-5-2 at $8/$40 with $0.20 cache reads, not as Fable 5', () => {
    const { rates, estimated } = resolveRates('claude-fable-5-2');
    expect(perM(rates.input)).toBe(8);
    expect(perM(rates.output)).toBe(40);
    expect(perM(rates.cacheRead)).toBe(0.2);
    expect(perM(rates.cacheWrite5m)).toBe(10);
    expect(estimated).toBe(false);
  });

  it('matches the [1m] suffix and a dated id', () => {
    expect(perM(resolveRates('claude-fable-5-2[1m]').rates.input)).toBe(8);
    expect(perM(resolveRates('claude-fable-5-2-20261101').rates.cacheRead)).toBe(0.2);
  });

  it('labels it Fable 5.2', () => {
    expect(resolvePricing('claude-fable-5-2', '2026-11-09').row.label).toBe('Fable 5.2');
  });
});

describe('resolvePricing — Sonnet 5.5', () => {
  // Sonnet 5.5 (2.1.284) launched at Sonnet 5's rates; the `sonnet-5` substring
  // also labelled it "Sonnet 5".
  it('labels claude-sonnet-5-5 as Sonnet 5.5, in its own color', () => {
    const { row } = resolvePricing('claude-sonnet-5-5', '2026-09-28');
    expect(row.label).toBe('Sonnet 5.5');
    expect(modelColor('claude-sonnet-5-5', 'light')).not.toBe(modelColor('claude-sonnet-5', 'light'));
  });

  it('prices it at $2/$10 with $0.20 cache reads until 2.1.296 halved them', () => {
    const { rates, estimated } = resolveRates('claude-sonnet-5-5[1m]', undefined, { date: '2026-10-08' });
    expect(perM(rates.input)).toBe(2);
    expect(perM(rates.output)).toBe(10);
    expect(perM(rates.cacheRead)).toBeCloseTo(0.2, 9);
    expect(estimated).toBe(false);
  });
});

describe('resolveRates — Haiku 5.5', () => {
  // Haiku 5.5 (2.1.293, CLI cost table `haiku_55`): $0.10/$0.50, standard cache
  // multipliers, native 1M window.
  it('prices claude-haiku-5-5 at $0.10/$0.50, not as legacy Haiku', () => {
    const { rates, estimated } = resolveRates('claude-haiku-5-5');
    expect(perM(rates.input)).toBeCloseTo(0.1, 9);
    expect(perM(rates.output)).toBeCloseTo(0.5, 9);
    // Sub-cent rates: perM() rounds to cents, so compare raw.
    expect(rates.cacheRead * 1_000_000).toBeCloseTo(0.01, 9);
    expect(rates.cacheWrite5m * 1_000_000).toBeCloseTo(0.125, 9);
    expect(perM(rates.cacheWrite1h)).toBeCloseTo(0.2, 9);
    expect(estimated).toBe(false);
  });

  it('labels it Haiku 5.5 in its own color with a 1M window', () => {
    const { row } = resolvePricing('claude-haiku-5-5', '2026-10-07');
    expect(row.label).toBe('Haiku 5.5');
    expect(modelColor('claude-haiku-5-5', 'light')).not.toBe(modelColor('claude-haiku-4-5', 'light'));
    expect(resolveContextWindow('claude-haiku-5-5')).toBe(1_000_000);
    expect(resolveContextWindow('claude-haiku-4-5')).toBe(200_000);
  });
});

describe('computeMessageCost — Haiku 5.5 long prompts', () => {
  // platform.claude.com pricing, "Long context pricing": a prompt over 100,000 tokens
  // (input + cache reads + cache writes) bills every token of that request at
  // $0.50/$2.50, cache reads $0.05, 5m writes $0.625, 1h writes $1.
  const usage = (input: number, cacheRead: number, cacheWrite: number, output = 1_000) => ({
    input_tokens: input,
    output_tokens: output,
    cache_read_input_tokens: cacheRead,
    cache_creation_input_tokens: cacheWrite,
    cache_creation: { ephemeral_5m_input_tokens: cacheWrite, ephemeral_1h_input_tokens: 0 },
  });

  it('prices a 150K-token prompt at the long-prompt rates, cache tokens included in the count', () => {
    const cost = computeMessageCost('claude-haiku-5-5', usage(10_000, 130_000, 10_000), null, '2026-12-07');
    expect(cost.inputUsd).toBeCloseTo(10_000 * 0.5 / MTOK, 12);
    expect(cost.cacheReadUsd).toBeCloseTo(130_000 * 0.05 / MTOK, 12);
    expect(cost.cacheWriteUsd).toBeCloseTo(10_000 * 0.625 / MTOK, 12);
    expect(cost.outputUsd).toBeCloseTo(1_000 * 2.5 / MTOK, 12);
  });

  it('prices 1h cache writes at $1 over the threshold', () => {
    const cost = computeMessageCost('claude-haiku-5-5', {
      input_tokens: 1_000,
      cache_read_input_tokens: 100_000,
      cache_creation_input_tokens: 5_000,
      cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 5_000 },
    });
    expect(cost.cacheWriteUsd).toBeCloseTo(5_000 * 1 / MTOK, 12);
  });

  it('prices a 50K-token prompt at the base rates', () => {
    const cost = computeMessageCost('claude-haiku-5-5', usage(5_000, 40_000, 5_000));
    expect(cost.inputUsd).toBeCloseTo(5_000 * 0.1 / MTOK, 12);
    expect(cost.cacheReadUsd).toBeCloseTo(40_000 * 0.01 / MTOK, 12);
    expect(cost.cacheWriteUsd).toBeCloseTo(5_000 * 0.125 / MTOK, 12);
    expect(cost.outputUsd).toBeCloseTo(1_000 * 0.5 / MTOK, 12);
  });

  it('keeps a prompt of exactly 100,000 tokens on the base rates', () => {
    const cost = computeMessageCost('claude-haiku-5-5', usage(0, 100_000, 0));
    expect(cost.cacheReadUsd).toBeCloseTo(100_000 * 0.01 / MTOK, 12);
  });

  it('leaves models without a long-prompt tier alone', () => {
    const cost = computeMessageCost('claude-sonnet-5', usage(10_000, 130_000, 10_000));
    expect(cost.inputUsd).toBeCloseTo(10_000 * 2 / MTOK, 12);
    expect(cost.outputUsd).toBeCloseTo(1_000 * 10 / MTOK, 12);
    const haiku45 = computeMessageCost('claude-haiku-4-5', usage(10_000, 130_000, 10_000));
    expect(haiku45.inputUsd).toBeCloseTo(10_000 * 1 / MTOK, 12);
  });

  it('prices token totals summed across requests at the base rates', () => {
    const cost = computeMessageCost('claude-haiku-5-5', usage(10_000, 130_000, 10_000), null, undefined, { summed: true });
    expect(cost.inputUsd).toBeCloseTo(10_000 * 0.1 / MTOK, 12);
  });

  it('lets a user row reprice the tier as one unit', () => {
    const rows = [{ pattern: 'haiku-5-5', effectiveFrom: '1970-01-01', longPromptAbove: 50_000, longInputPerM: 0.3, longOutputPerM: 1.5 }];
    const cost = computeMessageCost('claude-haiku-5-5', usage(5_000, 50_000, 0), rows);
    expect(cost.inputUsd).toBeCloseTo(5_000 * 0.3 / MTOK, 12);
    expect(cost.outputUsd).toBeCloseTo(1_000 * 1.5 / MTOK, 12);
  });
});

describe('resolveRates — Sonnet 5.5 cache reads', () => {
  // CLI 2.1.296 moved Sonnet 5.5's cache reads to $0.10/MTok (0.05x input), from
  // 2026-10-09, not retroactively.
  it('prices reads at $0.10 from 2026-10-09 with input/output still $2/$10', () => {
    const { rates, estimated } = resolveRates('claude-sonnet-5-5', undefined, { date: '2026-10-09' });
    expect(perM(rates.input)).toBe(2);
    expect(perM(rates.output)).toBe(10);
    expect(perM(rates.cacheRead)).toBeCloseTo(0.1, 9);
    expect(perM(rates.cacheWrite5m)).toBe(2.5);
    expect(perM(rates.cacheWrite1h)).toBe(4);
    expect(estimated).toBe(false);
  });

  it('keeps its label on both sides of the change and leaves Sonnet 5 alone', () => {
    expect(resolvePricing('claude-sonnet-5-5', '2026-10-08').row.label).toBe('Sonnet 5.5');
    expect(resolvePricing('claude-sonnet-5-5', '2026-10-09').row.label).toBe('Sonnet 5.5');
    expect(perM(resolveRates('claude-sonnet-5', undefined, { date: '2026-10-09' }).rates.cacheRead)).toBeCloseTo(0.2, 9);
  });
});

describe('resolveRates — Opus 5.5', () => {
  // Opus 5.5 (2.1.280): $4/$20, cache reads $0.20/MTok (0.05x input).
  it('prices claude-opus-5-5 at $4/$20 with $0.20 cache reads, not as Opus 5', () => {
    const { rates, estimated } = resolveRates('claude-opus-5-5');
    expect(perM(rates.input)).toBe(4);
    expect(perM(rates.output)).toBe(20);
    expect(perM(rates.cacheRead)).toBeCloseTo(0.2, 9);
    expect(perM(rates.cacheWrite5m)).toBe(5);
    expect(perM(rates.cacheWrite1h)).toBe(8);
    expect(estimated).toBe(false);
  });

  it('prices fast mode at $8/$40, per the CLI cost table', () => {
    const { rates } = resolveRates('claude-opus-5-5', undefined, { speed: 'fast' });
    expect(perM(rates.input)).toBe(8);
    expect(perM(rates.output)).toBe(40);
    expect(perM(rates.cacheWrite5m)).toBe(10);
    expect(perM(rates.cacheWrite1h)).toBe(16);
  });

  it('matches the [1m] suffix and leaves Opus 5 alone', () => {
    expect(perM(resolveRates('claude-opus-5-5[1m]').rates.input)).toBe(4);
    expect(perM(resolveRates('claude-opus-5').rates.input)).toBe(5);
  });
});

describe('resolvePricing — Opus 5.6 and Sonnet 5.6', () => {
  // 2.1.354 made both the family defaults. `opus-5` and `sonnet-5` are substrings of the new ids.
  it('prices claude-opus-5-6 at $4/$20 with $0.20 cache reads, not as Opus 5', () => {
    const { rates, estimated } = resolveRates('claude-opus-5-6[1m]');
    expect(estimated).toBe(false);
    expect(perM(rates.input)).toBe(4);
    expect(perM(rates.output)).toBe(20);
    expect(perM(rates.cacheRead)).toBe(0.2);
    expect(perM(rates.cacheWrite5m)).toBe(5);
    expect(perM(rates.cacheWrite1h)).toBe(8);
  });

  it('prices claude-opus-5-6 fast mode at $8/$40', () => {
    const { rates } = resolveRates('claude-opus-5-6', undefined, { speed: 'fast' });
    expect(perM(rates.input)).toBe(8);
    expect(perM(rates.output)).toBe(40);
  });

  it('prices claude-sonnet-5-6 at $2/$10 with $0.10 cache reads, not as Sonnet 5', () => {
    const { rates, estimated } = resolveRates('claude-sonnet-5-6');
    expect(estimated).toBe(false);
    expect(perM(rates.input)).toBe(2);
    expect(perM(rates.output)).toBe(10);
    expect(perM(rates.cacheRead)).toBe(0.1);
    expect(perM(rates.cacheWrite1h)).toBe(4);
  });

  it('labels both by version with a 1M window', () => {
    expect(resolvePricing('claude-opus-5-6', '2026-12-21').row.label).toBe('Opus 5.6');
    expect(resolvePricing('claude-sonnet-5-6', '2026-12-21').row.label).toBe('Sonnet 5.6');
    expect(resolveContextWindow('claude-opus-5-6')).toBe(1_000_000);
    expect(resolveContextWindow('claude-sonnet-5-6')).toBe(1_000_000);
  });
});
