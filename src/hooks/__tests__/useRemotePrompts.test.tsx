// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';

const api = vi.hoisted(() => ({ sessionGetRemotePrompts: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));

import { useRemotePrompts } from '../useRemotePrompts';
import { useRemotePromptsStore } from '@/stores/remotePromptsStore';

let listener: ((p: unknown) => void) | null = null;
beforeEach(() => {
  listener = null;
  useRemotePromptsStore.setState({ uuids: {} });
  api.sessionGetRemotePrompts.mockReset().mockResolvedValue(['u1']);
  (window as unknown as { electronAPI: unknown }).electronAPI = {
    onEvent: vi.fn((ch: string, cb: (p: unknown) => void) => {
      if (ch === 'session-remote-prompt:tab1') listener = cb;
      return () => {};
    }),
  };
});
afterEach(cleanup);

describe('useRemotePrompts', () => {
  it("seeds from the session's saved list, then adds what the daemon announces", async () => {
    renderHook(() => { useRemotePrompts('tab1', 's1'); });
    await waitFor(() => { expect(useRemotePromptsStore.getState().uuids).toEqual({ u1: true }); });
    expect(api.sessionGetRemotePrompts).toHaveBeenCalledWith('s1');
    act(() => { listener?.({ uuid: 'u2' }); });
    expect(useRemotePromptsStore.getState().uuids).toEqual({ u1: true, u2: true });
  });

  it('ignores a malformed announcement and asks nothing without a session id', () => {
    renderHook(() => { useRemotePrompts('tab1', null); });
    expect(api.sessionGetRemotePrompts).not.toHaveBeenCalled();
    act(() => { listener?.({ nope: 1 }); });
    expect(useRemotePromptsStore.getState().uuids).toEqual({});
  });
});
