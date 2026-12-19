// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';

const api = vi.hoisted(() => ({
  sessionGetRemoteControl: vi.fn(),
  sessionSetRemoteControl: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));

import { useRemoteControl } from '../useRemoteControl';
import { REMOTE_CONTROL_OFF } from '@/lib/remoteControl';

const ON = { wanted: true, status: 'on', sessionUrl: 'https://claude.ai/code/session_1', errorCode: null, error: null, notices: [] };

let listener: ((p: unknown) => void) | null = null;
beforeEach(() => {
  listener = null;
  api.sessionGetRemoteControl.mockReset().mockResolvedValue(REMOTE_CONTROL_OFF);
  api.sessionSetRemoteControl.mockReset().mockResolvedValue(ON);
  (window as unknown as { electronAPI: unknown }).electronAPI = {
    onEvent: vi.fn((ch: string, cb: (p: unknown) => void) => {
      if (ch === 'session-remote-control:tab1') listener = cb;
      return () => {};
    }),
  };
});
afterEach(cleanup);

describe('useRemoteControl', () => {
  it('seeds from the daemon, then follows what it announces', async () => {
    api.sessionGetRemoteControl.mockResolvedValue({ ...ON, status: 'connecting' });
    const { result } = renderHook(() => useRemoteControl('tab1'));
    await waitFor(() => { expect(result.current.state.status).toBe('connecting'); });
    act(() => { listener?.(ON); });
    expect(result.current.state).toEqual(ON);
  });

  it('stays off when the daemon has no session to report', async () => {
    api.sessionGetRemoteControl.mockRejectedValue(new Error('nope'));
    const { result } = renderHook(() => useRemoteControl('tab1'));
    await waitFor(() => { expect(api.sessionGetRemoteControl).toHaveBeenCalled(); });
    expect(result.current.state).toEqual(REMOTE_CONTROL_OFF);
  });

  it('reads a malformed push as off', async () => {
    const { result } = renderHook(() => useRemoteControl('tab1'));
    act(() => { listener?.(ON); });
    act(() => { listener?.({ status: 'nonsense' }); });
    expect(result.current.state).toEqual(REMOTE_CONTROL_OFF);
  });

  it('is busy while a toggle is in flight and takes the answer as the state', async () => {
    let release: (v: unknown) => void = () => {};
    api.sessionSetRemoteControl.mockReturnValue(new Promise((r) => { release = r; }));
    const { result } = renderHook(() => useRemoteControl('tab1'));
    let done: Promise<void> = Promise.resolve();
    act(() => { done = result.current.toggle(true); });
    expect(result.current.busy).toBe(true);
    await act(async () => { release(ON); await done; });
    expect(result.current.busy).toBe(false);
    expect(result.current.state).toEqual(ON);
    expect(api.sessionSetRemoteControl).toHaveBeenCalledWith('tab1', true);
  });

  it('a toggle the daemon could not take is a failed state, not a throw', async () => {
    api.sessionSetRemoteControl.mockRejectedValue(new Error('daemon down'));
    const { result } = renderHook(() => useRemoteControl('tab1'));
    await act(async () => { await result.current.toggle(true); });
    expect(result.current.state).toMatchObject({ status: 'error', error: 'daemon down' });
    expect(result.current.busy).toBe(false);
  });
});
