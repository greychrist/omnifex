// @vitest-environment jsdom
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useAcceptedStops } from '../useAcceptedStops';
import type { Subagent } from '@/lib/subagentStreams';

const row = (taskId: string): Subagent => ({
  toolUseId: `t-${taskId}`, taskId, description: '', status: 'running', colorIndex: 0, events: [], latest: null,
});

describe('useAcceptedStops', () => {
  it('ends a running row once the CLI accepts its stop', async () => {
    const send = vi.fn(async () => {});
    const { result } = renderHook(() => useAcceptedStops(send));
    await act(async () => { await result.current.stopTask('a1'); });
    expect(send).toHaveBeenCalledWith('a1');
    expect(result.current.apply([row('a1'), row('a2')]).map((s) => s.status)).toEqual(['stopped_unconfirmed', 'running']);
  });

  it('leaves the row running when the stop is refused', async () => {
    const { result } = renderHook(() => useAcceptedStops(async () => { throw new Error('Session is not running'); }));
    await act(async () => { await expect(result.current.stopTask('a1')).rejects.toThrow('Session is not running'); });
    expect(result.current.apply([row('a1')])[0].status).toBe('running');
  });
});
