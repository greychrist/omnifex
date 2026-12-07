// @vitest-environment node
// CLI 2.1.339: `auto_mode_unchecked` (auto mode's safety check did not run; an
// allow covers this call only) and 2.1.332's `hook_asked` / `hook_ask_reason`.
import { describe, it, expect, vi } from 'vitest';
import { createPermissionRequestHandler } from '../services/sessions/permissions';
import type { SessionHandle } from '../services/sessions/types';
import type { AgentPermissionRequest } from '../services/agents/types';

function harness(permissionMode = 'default') {
  const respondPermission = vi.fn(async () => {});
  const handle = {
    engine: { respondPermission },
    permissionMode,
    projectPath: '/Users/test/proj',
    permissionQueue: [] as unknown[],
  } as unknown as SessionHandle;
  const sendToRenderer = vi.fn();
  const fn = createPermissionRequestHandler(handle, 'tab-1', sendToRenderer as never, null);
  const card = () => sendToRenderer.mock.calls.find(([, m]) => (m as { type?: string })?.type === 'permission_request')?.[1] as
    Record<string, unknown> | undefined;
  return { fn, respondPermission, card };
}

function req(payload: Record<string, unknown>): AgentPermissionRequest {
  return { agent: 'claude', requestId: 'req-1', kind: 'tool', summary: 'tool', payload };
}

const EDIT = { tool_name: 'Edit', input: { file_path: '/Users/test/proj/a.ts', old_string: 'a', new_string: 'b' }, tool_use_id: 'tu-1' };

describe('auto_mode_unchecked', () => {
  it('reaches the card marked, with allow-once only', () => {
    const { fn, card } = harness();
    fn(req({ ...EDIT, auto_mode_unchecked: true }));
    expect(card()?.auto_mode_unchecked).toBe(true);
    expect(card()?.suppress_always_allow_rule).toBe(true);
  });

  it('is never auto-allowed by acceptEdits: nobody has checked it', () => {
    const { fn, respondPermission, card } = harness('acceptEdits');
    fn(req({ ...EDIT, auto_mode_unchecked: true }));
    expect(respondPermission).not.toHaveBeenCalled();
    expect(card()).toBeDefined();
  });

  it('is absent from an ordinary ask', () => {
    const { fn, card } = harness();
    fn(req(EDIT));
    expect(card()).not.toHaveProperty('auto_mode_unchecked');
  });
});

describe('hook_ask_reason', () => {
  it('reaches the card when a hook asked', () => {
    const { fn, card } = harness();
    fn(req({ ...EDIT, hook_asked: true, hook_ask_reason: 'Edits under src/ need review' }));
    expect(card()?.hook_ask_reason).toBe('Edits under src/ need review');
  });

  it('is dropped without hook_asked, and never lifts the prompt', () => {
    const { fn, respondPermission, card } = harness();
    fn(req({ ...EDIT, hook_ask_reason: 'stray' }));
    expect(card()).not.toHaveProperty('hook_ask_reason');
    expect(respondPermission).not.toHaveBeenCalled();
  });
});
