import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { usageFromReply } from '../services/usage-runner/reply';

// Real `get_usage` replies, minus `behaviors.week` and `behaviors.session_usage`.
const fixture = (name: string): unknown =>
  JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/get-usage', name), 'utf8'));

describe('usageFromReply — Max', () => {
  const data = usageFromReply(fixture('max-2.1.358.json'));

  it('reads every limit the CLI lists, in its order', () => {
    expect(data.windows).toEqual([
      { type: 'seven_day', label: 'Current week (all models)', pct_used: 2, resets_at: 1798498800 },
      { type: 'seven_day_fable', label: 'Current week (Fable)', pct_used: 0, resets_at: 1798498800 },
    ]);
  });

  it('reads the plan', () => {
    expect(data.subscription_type).toBe('max');
  });

  it('reads the last-24h recommendations', () => {
    expect(data.contributing).toEqual([
      { pct: 68, title: 'Start fresh when you switch tasks', detail: 'run /clear' },
      { pct: 32, title: 'Compact before you step away', detail: 'run /compact' },
      { pct: 19, title: 'Trim ~/Repos/personal/WIN/AGENTS.md', detail: '5k tokens per request' },
    ]);
  });

  it('reads the ranked tables', () => {
    expect(data.skills).toEqual([
      { name: 'deploy-to-dev', pct_used: 2 },
      { name: 'omnifex-release', pct_used: 2 },
    ]);
    expect(data.mcp_servers).toEqual([
      { name: 'omnifex-brain', pct_used: 3 },
      { name: 'claude.ai Context7', pct_used: 1 },
    ]);
    expect(data.subagents).toEqual([]);
    expect(data.plugins).toEqual([]);
  });
});

describe('usageFromReply — Enterprise', () => {
  const data = usageFromReply(fixture('enterprise-2.1.358.json'));

  it('has no windows and still reads the rest', () => {
    expect(data.windows).toEqual([]);
    expect(data.subscription_type).toBe('enterprise');
    expect(data.contributing[0]).toEqual({ pct: 85, title: 'Start fresh when you switch tasks', detail: 'run /clear' });
    expect(data.plugins).toEqual([{ name: 'superpowers', pct_used: 24 }]);
  });

  it('gives a recommendation with no detail an empty one', () => {
    expect(data.contributing[2]).toEqual({ pct: 24, title: 'Make /superpowers:brainstorming use less', detail: '' });
  });
});

describe('usageFromReply — shapes the CLI may send later', () => {
  const limit = (over: Record<string, unknown>): unknown => ({
    rate_limits: { limits: [{ kind: 'weekly_all', percent: 5, resets_at: '2026-12-28T23:00:00+00:00', scope: null, ...over }] },
  });

  it('maps the session meter to the five-hour window', () => {
    expect(usageFromReply(limit({ kind: 'session' })).windows[0]).toMatchObject({ type: 'five_hour', label: 'Current session' });
  });

  it('keeps a limit of an unknown kind, never drops it', () => {
    expect(usageFromReply(limit({ kind: 'monthly_all', percent: 40 })).windows).toEqual([
      { type: 'monthly_all', label: 'monthly all', pct_used: 40, resets_at: 1798498800 },
    ]);
  });

  it('keeps two unknown scoped limits apart by their scope key', () => {
    const reply = {
      rate_limits: {
        limits: [
          { kind: 'monthly_scoped', percent: 1, resets_at: null, scope_key: 'fable', scope: { model: { display_name: 'Fable' } } },
          { kind: 'monthly_scoped', percent: 2, resets_at: null, scope_key: 'opus', scope: { model: { display_name: 'Opus' } } },
        ],
      },
    };
    expect(usageFromReply(reply).windows.map((w) => [w.type, w.label])).toEqual([
      ['monthly_scoped_fable', 'monthly scoped (Fable)'],
      ['monthly_scoped_opus', 'monthly scoped (Opus)'],
    ]);
  });

  it('reads a missing or unparseable reset time as unknown', () => {
    expect(usageFromReply(limit({ resets_at: null })).windows[0].resets_at).toBeNull();
    expect(usageFromReply(limit({ resets_at: 'soon' })).windows[0].resets_at).toBeNull();
  });

  it('skips a limit with no percentage: there is nothing to draw', () => {
    expect(usageFromReply(limit({ percent: null })).windows).toEqual([]);
  });

  it('reads a reply with no rate limits or behaviors as empty', () => {
    expect(usageFromReply({ rate_limits: null })).toEqual({
      subscription_type: null,
      windows: [],
      contributing: [],
      skills: [],
      subagents: [],
      plugins: [],
      mcp_servers: [],
    });
    expect(usageFromReply(null).windows).toEqual([]);
  });
});
