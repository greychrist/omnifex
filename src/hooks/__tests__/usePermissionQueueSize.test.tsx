// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { usePermissionQueueSize } from '../usePermissionQueueSize';

type Listener = (payload: unknown) => void;

function fakeElectronApi() {
  const listeners = new Map<string, Set<Listener>>();
  window.electronAPI = {
    onEvent: (channel: string, l: Listener) => {
      const set = listeners.get(channel) ?? new Set();
      set.add(l);
      listeners.set(channel, set);
      return () => { set.delete(l); };
    },
  } as unknown as typeof window.electronAPI;
  return {
    emit: (channel: string, payload: unknown) => { for (const l of listeners.get(channel) ?? []) l(payload); },
    count: (channel: string) => listeners.get(channel)?.size ?? 0,
  };
}

describe('usePermissionQueueSize', () => {
  afterEach(cleanup);

  it('follows the daemon’s queue announcements for its tab', () => {
    const bus = fakeElectronApi();
    const { result } = renderHook(() => usePermissionQueueSize('tab-A'));
    expect(result.current).toBe(0);
    act(() => { bus.emit('permission-queue:tab-A', { waiting: 3 }); });
    expect(result.current).toBe(3);
    act(() => { bus.emit('permission-queue:tab-B', { waiting: 9 }); });
    expect(result.current).toBe(3);
  });

  it('treats a malformed announcement as an empty queue', () => {
    const bus = fakeElectronApi();
    const { result } = renderHook(() => usePermissionQueueSize('tab-A'));
    act(() => { bus.emit('permission-queue:tab-A', { waiting: 2 }); });
    act(() => { bus.emit('permission-queue:tab-A', null); });
    expect(result.current).toBe(0);
  });

  it('unsubscribes on unmount', () => {
    const bus = fakeElectronApi();
    const { unmount } = renderHook(() => usePermissionQueueSize('tab-A'));
    unmount();
    expect(bus.count('permission-queue:tab-A')).toBe(0);
  });
});
