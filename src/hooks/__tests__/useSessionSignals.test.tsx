// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useSessionSignals, AUTO_WINDOW_KEY, type SessionSignalsInput } from '../useSessionSignals';
import { DEFAULT_CONTEXT_PRESSURE } from '@/lib/contextPressure';
import { DEFAULT_CONTEXT_JUMP } from '@/lib/turnDelta';

function input(onAutoWindowChoice: (c: string) => void): SessionSignalsInput {
  return {
    tabId: 'tab-1',
    messages: [],
    contextTokens: 0,
    contextLimit: 1_000_000,
    pressureSetting: DEFAULT_CONTEXT_PRESSURE,
    jumpSetting: DEFAULT_CONTEXT_JUMP,
    sessionLive: true,
    turnInFlight: false,
    turnStartedAt: null,
    lastTurnMs: null,
    cacheTtlChange: null,
    mcpErrors: null,
    usageLimitResetsAt: null,
    accountMismatch: null,
    accountRestartable: false,
    autoWindowAnnouncement: { title: 't', body: 'b', modelName: 'Opus 5.5', keepLabel: 'Keep 1M' },
    handlers: { onCompact: vi.fn(), onSnoozeBoundary: vi.fn(), onRaiseContextBudget: vi.fn(), onRestartSession: vi.fn(), onAutoWindowChoice },
  };
}

describe('useSessionSignals — auto-compact window announcement', () => {
  it('sends the choice once and hides the card at once, so a second click cannot send again', () => {
    const sent = vi.fn();
    const props = input(sent);
    const { result } = renderHook(() => useSessionSignals(props));
    const card = () => result.current.queue.find((s) => s.key === AUTO_WINDOW_KEY);

    expect(card()).toBeDefined();
    act(() => { void card()!.actions![0].run(); });

    expect(sent).toHaveBeenCalledExactlyOnceWith('/autocompact auto all');
    expect(card()).toBeUndefined();
  });
});
