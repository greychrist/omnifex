// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { UsageRunData, UsageRunResult } from '@/lib/api';
import { UsageDetailPopover } from '../UsageDetailPopover';

const EMPTY: UsageRunData = {
  subscription_type: 'max',
  windows: [],
  contributing: [],
  skills: [],
  subagents: [],
  plugins: [],
  mcp_servers: [],
};

function show(data: UsageRunResult | null, onRefresh = vi.fn()) {
  render(
    <UsageDetailPopover
      open
      onOpenChange={() => {}}
      trigger={<button type="button">usage</button>}
      data={data}
      loading={false}
      onRefresh={onRefresh}
      nowMs={1_800_000_000_000}
    />,
  );
  return onRefresh;
}

const ok = (parsed: Partial<UsageRunData>): UsageRunResult => ({
  ok: true,
  observed_at: 1_800_000_000_000,
  parsed: { ...EMPTY, ...parsed },
});

afterEach(() => { cleanup(); });

describe('UsageDetailPopover', () => {
  it('draws one bar per window, labeled as the daemon labeled it', () => {
    show(ok({
      windows: [
        { type: 'seven_day', label: 'Current week (all models)', pct_used: 2, resets_at: 1798498800 },
        { type: 'seven_day_fable', label: 'Current week (Fable)', pct_used: 0, resets_at: null },
      ],
    }));
    expect(screen.getByText('Current week (all models)')).toBeTruthy();
    expect(screen.getByText('2%')).toBeTruthy();
    expect(screen.getByText('Current week (Fable)')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('shows a reset time only for a window that has one', () => {
    show(ok({
      windows: [
        { type: 'seven_day', label: 'Current week (all models)', pct_used: 2, resets_at: 1798498800 },
        { type: 'seven_day_fable', label: 'Current week (Fable)', pct_used: 0, resets_at: null },
      ],
    }));
    const resets = screen.getAllByText(/^Resets /);
    expect(resets).toHaveLength(1);
    expect(resets[0].textContent).toMatch(/Dec 28/);
  });

  it('omits the limits section when the account has no windows', () => {
    show(ok({ contributing: [{ pct: 85, title: 'Start fresh', detail: 'run /clear' }] }));
    expect(screen.queryByText('Limits')).toBeNull();
    expect(screen.getByText('85% Start fresh')).toBeTruthy();
    expect(screen.getByText('run /clear')).toBeTruthy();
  });

  it('lists the ranked tables that have rows', () => {
    show(ok({ mcp_servers: [{ name: 'omnifex-brain', pct_used: 3 }] }));
    expect(screen.getByText('MCP servers')).toBeTruthy();
    expect(screen.getByText('omnifex-brain')).toBeTruthy();
    expect(screen.queryByText('Skills')).toBeNull();
  });

  it('shows the error and still offers Refresh when the read failed', () => {
    const onRefresh = show({ ok: false, observed_at: 1_800_000_000_000, error: 'no get_usage reply within 20000ms' });
    expect(screen.getByText('no get_usage reply within 20000ms')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('refreshes when it opens, not when it closes', () => {
    const onRefresh = vi.fn();
    const onOpenChange = vi.fn();
    const view = (open: boolean) => (
      <UsageDetailPopover
        open={open}
        onOpenChange={onOpenChange}
        trigger={<button type="button">usage</button>}
        data={ok({})}
        loading={false}
        onRefresh={onRefresh}
      />
    );
    const { rerender } = render(view(false));
    fireEvent.click(screen.getByRole('button', { name: 'usage' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(onRefresh).toHaveBeenCalledOnce();

    rerender(view(true));
    fireEvent.click(screen.getByRole('button', { name: 'usage' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
