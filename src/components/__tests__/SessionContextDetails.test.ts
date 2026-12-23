import { describe, it, expect } from 'vitest';
import { readContext } from '@/components/SessionContextDetails';
import type { SessionContextUsage, SessionContextUsageCategory } from '@/lib/api';

const FREE_COLOR = 'rgba(148, 163, 184, 0.35)';

const usage = (categories: SessionContextUsageCategory[]): SessionContextUsage => ({
  categories,
  totalTokens: 50_000,
  maxTokens: 200_000,
  rawMaxTokens: 200_000,
  percentage: 25,
  model: 'claude-opus-5-5',
});

const bandsOf = (categories: SessionContextUsageCategory[], contextLimit = 200_000) =>
  readContext({ totalTokens: 0, contextLimit, contextUsage: usage(categories) })!.bands;

describe('readContext free-space detection', () => {
  it('classifies rows by the CLI row id (2.1.304+), not the English name', () => {
    const bands = bandsOf([
      { id: 'custom_agents', name: 'Agents available', tokens: 1_000, color: 'x' },
      { id: 'free_space', name: 'Unused', tokens: 100_000, color: 'x' },
    ]);
    expect(bands.find((b) => b.name === 'Agents available')!.color).not.toBe(FREE_COLOR);
    expect(bands.find((b) => b.name === 'Unused')!.color).toBe(FREE_COLOR);
  });

  it('keeps an id-bearing used row when the window is clamped', () => {
    const bands = bandsOf(
      [
        { id: 'custom_agents', name: 'Agents available', tokens: 1_000, color: 'x' },
        { id: 'free_space', name: 'Unused', tokens: 100_000, color: 'x' },
      ],
      100_000,
    );
    expect(bands.map((b) => b.name)).toContain('Agents available');
    expect(bands.map((b) => b.name)).not.toContain('Unused');
  });

  it('falls back to the name for a CLI that sends no id', () => {
    const bands = bandsOf([
      { name: 'Messages', tokens: 1_000, color: 'x' },
      { name: 'Free space', tokens: 100_000, color: 'x' },
    ]);
    expect(bands.find((b) => b.name === 'Free space')!.color).toBe(FREE_COLOR);
    expect(bands.find((b) => b.name === 'Messages')!.color).not.toBe(FREE_COLOR);
  });
});

describe('readContext tokens', () => {
  it('shows the transcript total when a running turn has passed the CLI reading', () => {
    const reading = readContext({ totalTokens: 62_000, contextLimit: 200_000, contextUsage: usage([]) })!;
    expect(reading.tokens).toBe(62_000);
    expect(reading.pct).toBe(31);
  });
});

describe('readContext band order', () => {
  const rows: SessionContextUsageCategory[] = [
    { id: 'system_prompt', name: 'System prompt', tokens: 3_000, color: 'x', kind: 'used' },
    { id: 'mcp_tools_deferred', name: 'MCP tools (deferred)', tokens: 68_000, color: 'x', kind: 'deferred', isDeferred: true },
    { id: 'free_space', name: 'Free space', tokens: 130_000, color: 'x', kind: 'free' },
    { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: 33_000, color: 'x', kind: 'buffer' },
    { id: 'messages', name: 'Messages', tokens: 34_000, color: 'x', kind: 'used' },
  ];

  it('fills from the left: used largest first, then free, then the compaction buffer', () => {
    const bands = bandsOf(rows);
    expect(bands.filter((b) => b.inWindow).map((b) => b.name)).toEqual([
      'Messages', 'System prompt', 'Free space', 'Autocompact buffer',
    ]);
  });

  it('keeps deferred rows out of the window, listed last', () => {
    const bands = bandsOf(rows);
    expect(bands.at(-1)).toMatchObject({ name: 'MCP tools (deferred)', inWindow: false });
  });

  it('places synthesized free space before the buffer, ignoring deferred tokens', () => {
    const bands = bandsOf(rows.filter((r) => r.id !== 'free_space'));
    expect(bands.filter((b) => b.inWindow).map((b) => [b.name, b.value])).toEqual([
      ['Messages', 34_000], ['System prompt', 3_000], ['Free', 130_000], ['Autocompact buffer', 33_000],
    ]);
  });

  it('classifies by id when a CLI sends no kind', () => {
    const bands = bandsOf(rows.map(({ kind: _kind, isDeferred: _d, ...r }) => r));
    expect(bands.filter((b) => b.inWindow).map((b) => b.name)).toEqual([
      'Messages', 'System prompt', 'Free space', 'Autocompact buffer',
    ]);
    expect(bands.at(-1)!.inWindow).toBe(false);
  });
});
