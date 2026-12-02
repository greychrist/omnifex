import { describe, it, expect } from 'vitest';
import { readCompactWindow, compactWindowText } from '@/lib/compactWindow';
import type { SessionContextUsage } from '@/lib/api';

const usage = (over: Partial<SessionContextUsage>): SessionContextUsage => ({
  categories: [],
  totalTokens: 90_000,
  maxTokens: 400_000,
  rawMaxTokens: 400_000,
  percentage: 22,
  model: 'claude-opus-5-5',
  ...over,
});

describe('readCompactWindow', () => {
  it('reads the auto window below a 1M model as capped', () => {
    const cw = readCompactWindow(
      usage({ autocompactSource: 'experiment', autoCompactThreshold: 367_000, isAutoCompactEnabled: true }),
      1_000_000,
    );
    expect(cw).toEqual({ window: 400_000, modelWindow: 1_000_000, compactAt: 367_000, source: 'auto', capped: true });
  });

  it('reads a full window saved in settings as uncapped', () => {
    const cw = readCompactWindow(
      usage({ maxTokens: 1_000_000, rawMaxTokens: 1_000_000, autocompactSource: 'settings', autoCompactThreshold: 967_000, isAutoCompactEnabled: true }),
      1_000_000,
    );
    expect(cw).toMatchObject({ window: 1_000_000, compactAt: 967_000, source: 'settings', capped: false });
  });

  it.each([
    ['env', 'env'],
    ['clientdata', 'auto'],
    ['auto', 'auto'],
    ['model-default', 'default'],
    ['unknown-model', 'default'],
  ] as const)('maps source %s to %s', (raw, mapped) => {
    expect(readCompactWindow(usage({ autocompactSource: raw, autoCompactThreshold: 367_000 }), 1_000_000)?.source).toBe(mapped);
  });

  it('leaves an unrecognized source unnamed', () => {
    expect(readCompactWindow(usage({ autocompactSource: 'quantum', autoCompactThreshold: 367_000 }), 1_000_000)?.source).toBeUndefined();
  });

  it('has no compaction point when auto-compact is off', () => {
    const cw = readCompactWindow(usage({ autocompactSource: 'experiment', autoCompactThreshold: 367_000, isAutoCompactEnabled: false }), 1_000_000);
    expect(cw?.compactAt).toBeNull();
  });

  it('takes the window as the model window when the catalog knows none', () => {
    expect(readCompactWindow(usage({ autocompactSource: 'experiment', autoCompactThreshold: 367_000 }), undefined))
      .toMatchObject({ modelWindow: 400_000, capped: false });
  });

  it('is absent for a CLI that reports no compaction fields', () => {
    expect(readCompactWindow(usage({}), 1_000_000)).toBeNull();
    expect(readCompactWindow(null, 1_000_000)).toBeNull();
  });
});

describe('compactWindowText', () => {
  it('names the cap against the model window', () => {
    expect(compactWindowText({ window: 400_000, modelWindow: 1_000_000, compactAt: 367_000, source: 'auto', capped: true }))
      .toBe('compacts at 367k · window 400k of 1M · Claude Code auto');
  });

  it('names a full window', () => {
    expect(compactWindowText({ window: 1_000_000, modelWindow: 1_000_000, compactAt: 967_000, source: 'settings', capped: false }))
      .toBe('compacts at 967k · full 1M window · your setting');
  });

  it('says when auto-compact is off', () => {
    expect(compactWindowText({ window: 1_000_000, modelWindow: 1_000_000, compactAt: null, source: 'env', capped: false }))
      .toBe('auto-compact off · full 1M window · CLAUDE_CODE_AUTO_COMPACT_WINDOW');
  });

  it('drops an unnamed source and keeps fractional millions', () => {
    expect(compactWindowText({ window: 1_500_000, modelWindow: 1_500_000, compactAt: 1_450_000, source: undefined, capped: false }))
      .toBe('compacts at 1.45M · full 1.5M window');
  });
});
