// @vitest-environment node
// Background subagents ask in bursts: the card must name the asking agent and
// say how many asks wait behind it, since only the head is ever on screen.
import { describe, it, expect, vi } from 'vitest';
import {
  createPermissionRequestHandler,
  createPermissionCancelHandler,
  respondPermission,
} from '../services/sessions/permissions';
import type { SessionHandle, SendToRenderer } from '../services/sessions/types';
import type { AgentPermissionRequest } from '../services/agents/types';

function harness() {
  const handle = {
    engine: { respondPermission: vi.fn(async () => {}) },
    permissionMode: 'default',
    projectPath: '/Users/test/proj',
    configDir: '/cfg',
    permissionQueue: [] as unknown[],
  } as unknown as SessionHandle;
  const sent: { channel: string; payload: unknown }[] = [];
  const sendToRenderer: SendToRenderer = (channel, ...args) => { sent.push({ channel, payload: args[0] }); };
  const ask = createPermissionRequestHandler(handle, 'tab-1', sendToRenderer, null);
  const cancel = createPermissionCancelHandler(handle, 'tab-1', sendToRenderer);
  return { handle, sent, sendToRenderer, ask, cancel };
}

const bash = (requestId: string, extra: Record<string, unknown> = {}): AgentPermissionRequest => ({
  agent: 'claude',
  requestId,
  kind: 'tool',
  summary: 'tool',
  payload: { tool_name: 'Bash', input: { command: `echo ${requestId}` }, tool_use_id: `tu-${requestId}`, ...extra },
});

const cards = (sent: { channel: string; payload: unknown }[]) =>
  sent.filter((s) => (s.payload as { type?: string } | null)?.type === 'permission_request')
    .map((s) => s.payload as { request_id: string; agent_id?: string });

const queueSizes = (sent: { channel: string; payload: unknown }[]) =>
  sent.filter((s) => s.channel === 'permission-queue:tab-1').map((s) => (s.payload as { waiting: number }).waiting);

describe('permission queue visibility', () => {
  it('forwards the asking subagent id to the card', () => {
    const t = harness();
    t.ask(bash('r1', { agent_id: 'a24e991fd3a21ac2a' }));
    expect(cards(t.sent)[0].agent_id).toBe('a24e991fd3a21ac2a');
  });

  it('leaves agent_id off for a main-thread ask', () => {
    const t = harness();
    t.ask(bash('r1'));
    expect(cards(t.sent)[0]).not.toHaveProperty('agent_id');
  });

  it('announces the queue size as asks arrive and are answered', () => {
    const t = harness();
    t.ask(bash('r1'));
    t.ask(bash('r2'));
    t.ask(bash('r3'));
    respondPermission(t.handle, 'tab-1', t.sendToRenderer, 'deny', undefined, undefined, null, 'r1');
    expect(queueSizes(t.sent)).toEqual([1, 2, 3, 2]);
    expect(cards(t.sent).map((c) => c.request_id)).toEqual(['r1', 'r2']);
  });

  it('announces the queue size when the CLI withdraws an ask', () => {
    const t = harness();
    t.ask(bash('r1'));
    t.ask(bash('r2'));
    t.cancel('r2');
    expect(queueSizes(t.sent)).toEqual([1, 2, 1]);
  });
});
