// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { usePermissions } from '../usePermissions';
import { api } from '@/lib/api';
import type { PermissionRequestPayload } from '@/lib/types/permissionRequest';

vi.mock('@/lib/api', () => ({
  api: { respondPermission: vi.fn() },
}));

const respond = vi.mocked(api.respondPermission);

const card = (requestId: string): PermissionRequestPayload => ({
  requestId,
  toolName: 'Bash',
  toolInput: { command: 'ls' },
  suggestions: [],
});

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe('usePermissions', () => {
  beforeEach(() => {
    respond.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('answers the request on screen by its id', async () => {
    respond.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePermissions());
    act(() => { result.current.setPendingPermission(card('req-1')); });

    await act(async () => { result.current.handlePermissionDeny('tab-A'); });

    expect(respond).toHaveBeenCalledWith('tab-A', 'req-1', 'deny', undefined, undefined);
    expect(result.current.pendingPermission).toBeNull();
  });

  it('keeps the next card when it arrives before the answer is acknowledged', async () => {
    const ack = deferred();
    respond.mockReturnValue(ack.promise);
    const { result } = renderHook(() => usePermissions());
    act(() => { result.current.setPendingPermission(card('req-1')); });

    act(() => { result.current.handlePermissionAllow('tab-A', []); });
    act(() => { result.current.setPendingPermission(card('req-2')); });
    await act(async () => { ack.resolve(); await ack.promise; });

    expect(result.current.pendingPermission?.requestId).toBe('req-2');
  });

  it('keeps the card up when the answer fails to reach the daemon', async () => {
    respond.mockRejectedValue(Object.assign(new Error('socket closed'), { code: 'DISCONNECTED' }));
    const { result } = renderHook(() => usePermissions());
    act(() => { result.current.setPendingPermission(card('req-1')); });

    await act(async () => { result.current.handlePermissionDeny('tab-A'); });

    expect(result.current.pendingPermission?.requestId).toBe('req-1');
  });

  it('drops the card when the daemon no longer holds the request', async () => {
    respond.mockRejectedValue(Object.assign(new Error('gone'), { code: 'PERMISSION_NOT_PENDING' }));
    const { result } = renderHook(() => usePermissions());
    act(() => { result.current.setPendingPermission(card('req-1')); });

    await act(async () => { result.current.handlePermissionDeny('tab-A'); });

    expect(result.current.pendingPermission).toBeNull();
  });

  it('sends the rewritten input with an allow', async () => {
    respond.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePermissions());
    act(() => { result.current.setPendingPermission(card('req-1')); });

    await act(async () => { result.current.handlePermissionAllowWithInput('tab-A', { answers: {} }); });

    expect(respond).toHaveBeenCalledWith('tab-A', 'req-1', 'allow', { answers: {} }, undefined);
  });
});
