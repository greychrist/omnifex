// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { LimaStatsSnapshot } from '@/lib/api';

const handlers: ((snap: LimaStatsSnapshot) => void)[] = [];
const api = vi.hoisted(() => ({
  limaVmStats: vi.fn(),
  onLimaStats: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

import { useLimaStats } from '../useLimaStats';

const snap = (sampledAt: number): LimaStatsSnapshot => ({ sampledAt, hostMemoryBytes: 1, vms: [], issues: [] });

beforeEach(() => {
  handlers.length = 0;
  api.limaVmStats.mockReset().mockResolvedValue(snap(1));
  api.onLimaStats.mockReset().mockImplementation((cb: (s: LimaStatsSnapshot) => void) => {
    handlers.push(cb);
    return () => { handlers.splice(handlers.indexOf(cb), 1); };
  });
});

describe('useLimaStats', () => {
  it('loads the latest snapshot, then follows pushed ones', async () => {
    const { result } = renderHook(() => useLimaStats());
    await waitFor(() => expect(result.current?.sampledAt).toBe(1));
    act(() => { handlers[0](snap(2)); });
    expect(result.current?.sampledAt).toBe(2);
  });

  it('never lets a late initial fetch overwrite a newer pushed snapshot', async () => {
    let resolve!: (s: LimaStatsSnapshot) => void;
    api.limaVmStats.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { result } = renderHook(() => useLimaStats());
    act(() => { handlers[0](snap(5)); });
    await act(async () => { resolve(snap(1)); });
    expect(result.current?.sampledAt).toBe(5);
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => useLimaStats());
    expect(handlers).toHaveLength(1);
    unmount();
    expect(handlers).toHaveLength(0);
  });

  it('survives a failed initial fetch', async () => {
    api.limaVmStats.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useLimaStats());
    await act(async () => {});
    expect(result.current).toBeNull();
  });
});
