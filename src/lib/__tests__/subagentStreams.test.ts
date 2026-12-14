import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { JsonlNode } from '@/types/jsonl';
import {
  deriveSubagents,
  applySubagentMeta,
  clearCompleted,
  isTaskLifecycleMarker,
  hasRunningSubagent,
  colorIndexFor,
  SUBAGENT_PALETTE_SIZE,
  createSubagentColorAllocator,
  notificationStatsByToolUse,
  countActiveSubagents,
  forwardedByAgentId,
  withoutLiveProcess,
  withLocalStops,
} from '../subagentStreams';

const TOOL_USE_ID = 'toolu_TEST_1';
const TOOL_USE_ID_2 = 'toolu_TEST_2';

function agentToolUse(
  id: string,
  description = 'Explore repo',
  subagentType = 'Explore',
  runInBackground = false,
): JsonlNode {
  return {
    kind: 'assistant', sessionId: '', receivedAt: '',
    raw: {
      type: 'assistant',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id,
            name: 'Agent',
            input: {
              description,
              subagent_type: subagentType,
              prompt: 'go',
              ...(runInBackground ? { run_in_background: true } : {}),
            },
          },
        ],
      },
    },
  } as unknown as JsonlNode;
}

function taskStarted(
  toolUseId: string,
  taskId = 'task_1',
  description = 'Explore repo',
  extras: { ambient?: boolean } = {},
): JsonlNode {
  return {
    kind: 'unknown', sessionId: '', receivedAt: '',
    raw: {
      type: 'system',
      subtype: 'task_started',
      task_id: taskId,
      tool_use_id: toolUseId,
      description,
      task_type: 'local_agent',
      ...(extras.ambient !== undefined ? { ambient: extras.ambient } : {}),
    },
  } as unknown as JsonlNode;
}

function taskProgress(
  toolUseId: string,
  description: string,
  extras: Partial<{ last_tool_name: string; total_tokens: number; tool_uses: number; duration_ms: number; summary: string }> = {},
): JsonlNode {
  return {
    kind: 'unknown', sessionId: '', receivedAt: '',
    raw: {
      type: 'system',
      subtype: 'task_progress',
      ...(extras.summary !== undefined ? { summary: extras.summary } : {}),
      task_id: 'task_1',
      tool_use_id: toolUseId,
      description,
      last_tool_name: extras.last_tool_name,
      usage: {
        total_tokens: extras.total_tokens ?? 0,
        tool_uses: extras.tool_uses ?? 0,
        duration_ms: extras.duration_ms ?? 0,
      },
    },
  } as unknown as JsonlNode;
}

function taskNotification(
  toolUseId: string,
  status: 'completed' | 'failed' = 'completed',
  summary = 'done',
): JsonlNode {
  return {
    kind: 'unknown', sessionId: '', receivedAt: '',
    raw: {
      type: 'system',
      subtype: 'task_notification',
      task_id: 'task_1',
      tool_use_id: toolUseId,
      status,
      summary,
      usage: { total_tokens: 42060, tool_uses: 29, duration_ms: 37747 },
    },
  } as unknown as JsonlNode;
}

// Patch shape mirrors the CLI's CliTaskUpdatedMessage.
function taskUpdated(
  taskId: string,
  patch: {
    status?: 'pending' | 'running' | 'completed' | 'failed' | 'killed';
    description?: string;
    end_time?: number;
    total_paused_ms?: number;
    error?: string;
    is_backgrounded?: boolean;
  },
): JsonlNode {
  return {
    kind: 'unknown', sessionId: '', receivedAt: '',
    raw: {
      type: 'system',
      subtype: 'task_updated',
      task_id: taskId,
      patch,
    },
  } as unknown as JsonlNode;
}

function toolResult(
  toolUseId: string,
  isError = false,
  text = 'result text',
): JsonlNode {
  return {
    kind: 'user', userKind: 'tool-result', sessionId: '', receivedAt: '',
    raw: {
      type: 'user',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: toolUseId,
            is_error: isError,
            content: text,
          },
        ],
      },
    },
  } as unknown as JsonlNode;
}

describe('deriveSubagents — dispatch brief', () => {
  it('carries the Agent dispatch prompt as the row\'s brief', () => {
    const [sub] = deriveSubagents([agentToolUse(TOOL_USE_ID)]);
    expect(sub.prompt).toBe('go');
  });

  it('keeps the dispatch description as the purpose while progress moves on', () => {
    const [sub] = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Map the repo'),
      taskStarted(TOOL_USE_ID, 'task_1', 'Map the repo'),
      taskProgress(TOOL_USE_ID, 'cd /tmp && ls'),
    ]);
    expect(sub.description).toBe('Map the repo');
    expect(sub.latest?.description).toBe('cd /tmp && ls');
  });
});

describe('agent progress summaries (task_progress.summary)', () => {
  // The CLI writes a summary on some task_progress frames only, about every 30 s
  // with agentProgressSummaries on.
  it('keeps the latest summary on the agent, and the summary on its log entry', () => {
    const [sub] = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'Map the call graph', { last_tool_name: 'Read', tool_uses: 1 }),
      taskProgress(TOOL_USE_ID, 'Map the call graph', { summary: 'Reading runtime.ts', tool_uses: 1 }),
      taskProgress(TOOL_USE_ID, 'Map the call graph', { last_tool_name: 'Read', tool_uses: 2 }),
    ]);
    expect(sub.progressSummary).toBe('Reading runtime.ts');
    expect(sub.events.map((e) => e.summary)).toEqual([undefined, 'Reading runtime.ts', undefined]);
  });

  it('has no summary when the CLI sent none', () => {
    const [sub] = deriveSubagents([agentToolUse(TOOL_USE_ID), taskProgress(TOOL_USE_ID, 'x')]);
    expect(sub.progressSummary).toBeUndefined();
  });
});

describe('isTaskLifecycleMarker', () => {
  it('matches task_started/progress/notification', () => {
    expect(isTaskLifecycleMarker({ type: 'system', subtype: 'task_started' })).toBe(true);
    expect(isTaskLifecycleMarker({ type: 'system', subtype: 'task_progress' })).toBe(true);
    expect(isTaskLifecycleMarker({ type: 'system', subtype: 'task_notification' })).toBe(true);
  });

  it('rejects non-task system messages', () => {
    expect(isTaskLifecycleMarker({ type: 'system', subtype: 'init' })).toBe(false);
    expect(isTaskLifecycleMarker({ type: 'system', subtype: 'hook_started' })).toBe(false);
  });

  it('rejects non-system messages', () => {
    expect(isTaskLifecycleMarker({ type: 'assistant' })).toBe(false);
  });
});

describe('colorIndexFor', () => {
  it('is deterministic for the same id', () => {
    expect(colorIndexFor(TOOL_USE_ID)).toBe(colorIndexFor(TOOL_USE_ID));
  });

  it('returns an index in range', () => {
    const idx = colorIndexFor(TOOL_USE_ID);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(SUBAGENT_PALETTE_SIZE);
  });

  it('typically differs across different ids', () => {
    const ids = ['toolu_a', 'toolu_b', 'toolu_c', 'toolu_d', 'toolu_e', 'toolu_f', 'toolu_g'];
    const colors = new Set(ids.map(colorIndexFor));
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe('createSubagentColorAllocator', () => {
  it('assigns distinct indices to N <= palette size toolUseIds', () => {
    const allocator = createSubagentColorAllocator();
    const indices = new Set<number>();
    for (let i = 0; i < SUBAGENT_PALETTE_SIZE; i++) {
      indices.add(allocator.acquire(`tool-${i}`));
    }
    expect(indices.size).toBe(SUBAGENT_PALETTE_SIZE);
  });

  it('returns the same index for the same toolUseId on repeated calls', () => {
    const allocator = createSubagentColorAllocator();
    const first = allocator.acquire('tool-x');
    const second = allocator.acquire('tool-x');
    expect(first).toBe(second);
  });

  it('release frees the slot for a future allocation', () => {
    const allocator = createSubagentColorAllocator();
    const ids: string[] = [];
    for (let i = 0; i < SUBAGENT_PALETTE_SIZE; i++) ids.push(`t-${i}`);
    const idx0 = allocator.acquire(ids[0]);
    for (let i = 1; i < SUBAGENT_PALETTE_SIZE; i++) allocator.acquire(ids[i]);
    allocator.release(ids[0]);
    expect(allocator.acquire('newcomer')).toBe(idx0);
  });

  it('falls back to hash-mod when palette is saturated', () => {
    const allocator = createSubagentColorAllocator();
    for (let i = 0; i < SUBAGENT_PALETTE_SIZE; i++) allocator.acquire(`t-${i}`);
    const overflowIdx = allocator.acquire('overflow');
    expect(overflowIdx).toBeGreaterThanOrEqual(0);
    expect(overflowIdx).toBeLessThan(SUBAGENT_PALETTE_SIZE);
  });

  it('release is a no-op for an unknown toolUseId', () => {
    const allocator = createSubagentColorAllocator();
    expect(() => allocator.release('never-acquired')).not.toThrow();
  });
});

describe('applySubagentMeta', () => {
  it('merges model and authoritative stats onto the matching toolUseId', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta(subs, {
      [TOOL_USE_ID]: {
        model: 'claude-haiku-4-5-20251001',
        agentType: 'code-reviewer',
        totalTokens: 71591,
        durationMs: 53161,
        toolUseCount: 20,
      },
    });
    expect(merged[0].model).toBe('claude-haiku-4-5-20251001');
    expect(merged[0].finalTotalTokens).toBe(71591);
    expect(merged[0].finalDurationMs).toBe(53161);
    expect(merged[0].finalToolUseCount).toBe(20);
  });

  it('fills agentType from meta only when the dispatch did not provide one', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID, 'desc', 'Explore'), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta(subs, { [TOOL_USE_ID]: { agentType: 'code-reviewer' } });
    expect(merged[0].agentType).toBe('Explore');
  });

  it('fills a missing taskId from the meta agentId', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta([{ ...subs[0], taskId: undefined }], { [TOOL_USE_ID]: { agentId: 'a42' } });
    expect(merged[0].taskId).toBe('a42');
  });

  it('keeps a taskId the stream already set', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta([{ ...subs[0], taskId: 'live' }], { [TOOL_USE_ID]: { agentId: 'a42' } });
    expect(merged[0].taskId).toBe('live');
  });

  it('leaves rows without a meta entry unchanged', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta(subs, {});
    expect(merged[0].model).toBeUndefined();
    expect(merged[0].finalTotalTokens).toBeUndefined();
  });

  it('does not mutate the input array', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    applySubagentMeta(subs, { [TOOL_USE_ID]: { model: 'claude-opus-4-8' } });
    expect(subs[0].model).toBeUndefined();
  });

  it('merges the subagent\'s own effort', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta(subs, { [TOOL_USE_ID]: { effort: 'high' } });
    expect(merged[0].effort).toBe('high');
  });

  it('leaves effort undefined when meta carries none', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);
    const merged = applySubagentMeta(subs, { [TOOL_USE_ID]: { model: 'claude-opus-4-8' } });
    expect(merged[0].effort).toBeUndefined();
  });
});

// A nested subagent's dispatch is in its parent's transcript, never the main
// stream; the sidecars are the only record.
describe('applySubagentMeta — nested subagents', () => {
  const CHILD_ID = 'toolu_CHILD';
  const parentOnly = () =>
    deriveSubagents([agentToolUse(TOOL_USE_ID), taskNotification(TOOL_USE_ID)]);

  const nestedMeta = () => ({
    [TOOL_USE_ID]: { agentId: 'a987', agentType: 'general-purpose', spawnDepth: 1 },
    [CHILD_ID]: {
      agentId: 'a843',
      agentType: 'general-purpose',
      parentAgentId: 'a987',
      spawnDepth: 2,
      model: 'claude-haiku-4-5-20251001',
    },
  });

  it('adds a row for a nested subagent the main stream never dispatched', () => {
    const merged = applySubagentMeta(parentOnly(), nestedMeta());
    expect(merged).toHaveLength(2);
    const child = merged.find((s) => s.toolUseId === CHILD_ID);
    expect(child?.model).toBe('claude-haiku-4-5-20251001');
    expect(child?.agentType).toBe('general-purpose');
  });

  it('links the nested row to its parent ROW, not just the parent agentId', () => {
    // Rows are keyed by toolUseId, so the sidecar's agentId resolves through the
    // meta map.
    const merged = applySubagentMeta(parentOnly(), nestedMeta());
    const child = merged.find((s) => s.toolUseId === CHILD_ID);
    expect(child?.parentToolUseId).toBe(TOOL_USE_ID);
  });

  it('places the nested row directly after its parent', () => {
    const merged = applySubagentMeta(parentOnly(), nestedMeta());
    expect(merged.map((s) => s.toolUseId)).toEqual([TOOL_USE_ID, CHILD_ID]);
  });

  it('marks a child of a returned parent as inferred, not confirmed, complete', () => {
    // CLI 2.1.232: an agent can background its own children and return without
    // them.
    const merged = applySubagentMeta(parentOnly(), nestedMeta());
    const parent = merged.find((s) => s.toolUseId === TOOL_USE_ID);
    const child = merged.find((s) => s.toolUseId === CHILD_ID);
    expect(parent?.status).toBe('completed');
    expect(child?.status).toBe('completed_inferred');
  });

  it('prefers the child\'s own notification over any inference', () => {
    const merged = applySubagentMeta(parentOnly(), nestedMeta(), {
      [CHILD_ID]: { status: 'completed', summary: 'child done', totalTokens: 42 },
    });
    const child = merged.find((s) => s.toolUseId === CHILD_ID);
    expect(child?.status).toBe('completed');
    expect(child?.latest?.totalTokens).toBe(42);
  });

  it('shows a nested row as running while its parent still is', () => {
    const running = deriveSubagents([agentToolUse(TOOL_USE_ID)]);
    expect(running[0].status).toBe('running');
    const merged = applySubagentMeta(running, nestedMeta());
    expect(merged.find((s) => s.toolUseId === CHILD_ID)?.status).toBe('running');
  });

  it('does not invent rows for depth-1 meta with no dispatch', () => {
    const merged = applySubagentMeta([], {
      [TOOL_USE_ID]: { agentId: 'a987', spawnDepth: 1 },
    });
    expect(merged).toEqual([]);
  });

  it('skips a nested entry whose parent cannot be resolved', () => {
    const merged = applySubagentMeta(parentOnly(), {
      [CHILD_ID]: { agentId: 'a843', parentAgentId: 'MISSING', spawnDepth: 2 },
    });
    expect(merged).toHaveLength(1);
    expect(merged[0].toolUseId).toBe(TOOL_USE_ID);
  });

  it('leaves parentToolUseId unset on ordinary depth-1 rows', () => {
    const merged = applySubagentMeta(parentOnly(), nestedMeta());
    expect(merged.find((s) => s.toolUseId === TOOL_USE_ID)?.parentToolUseId).toBeUndefined();
  });

  it('does not mutate the input array', () => {
    const subs = parentOnly();
    applySubagentMeta(subs, nestedMeta());
    expect(subs).toHaveLength(1);
  });
});

describe('deriveSubagents', () => {
  it('returns empty for transcripts with no subagents', () => {
    const msgs: JsonlNode[] = [
      { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'hi' }] } } } as any,
      { kind: 'assistant', sessionId: '', receivedAt: '', raw: { type: 'assistant', message: { content: [{ type: 'text', text: 'hello' }] } } } as any,
    ];
    expect(deriveSubagents(msgs)).toEqual([]);
  });

  it('creates a running subagent from the parent Agent tool_use alone', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID, 'Map session flow', 'Explore')]);
    expect(subs).toHaveLength(1);
    expect(subs[0].toolUseId).toBe(TOOL_USE_ID);
    expect(subs[0].agentType).toBe('Explore');
    expect(subs[0].description).toBe('Map session flow');
    expect(subs[0].status).toBe('running');
    expect(subs[0].latest).toBeNull();
  });

  it('enriches the subagent with task_started metadata', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_abc', 'Explore repo'),
    ]);
    expect(subs[0].taskId).toBe('task_abc');
    expect(subs[0].status).toBe('running');
  });

  it('accumulates progress events and tracks latest', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'Finding files', { last_tool_name: 'Glob', tool_uses: 1, duration_ms: 100 }),
      taskProgress(TOOL_USE_ID, 'Reading session lifecycle', { last_tool_name: 'Read', tool_uses: 2, duration_ms: 500 }),
    ]);
    expect(subs[0].events).toHaveLength(2);
    expect(subs[0].latest?.description).toBe('Reading session lifecycle');
    expect(subs[0].latest?.lastToolName).toBe('Read');
    expect(subs[0].latest?.toolUses).toBe(2);
  });

  it('marks completed on task_notification(status=completed)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'working'),
      taskNotification(TOOL_USE_ID, 'completed', 'Finished exploration'),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].summary).toBe('Finished exploration');
    expect(subs[0].latest?.totalTokens).toBe(42060);
  });

  // CLI 2.1.333: a subagent that finished a turn but waits on agents it started is not done.
  it('keeps a subagent running through a waiting_on_agents notification', () => {
    const waiting = taskNotification(TOOL_USE_ID, 'completed', 'Started two helpers');
    ((waiting as unknown as { raw: Record<string, unknown> }).raw).waiting_on_agents = true;
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      waiting,
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'merging helper reports'),
    ]);
    expect(subs[0].status).toBe('running');
    expect(subs[0].summary).toBeUndefined();
    expect(subs[0].latest?.description).toBe('merging helper reports');
  });

  // Probed on 2.1.347: task_updated closes the run first, then the notice says it is only waiting.
  it('reopens a subagent whose notice ends in the waiting note, and keeps its rerun live', () => {
    const waiting = taskNotification(TOOL_USE_ID, 'completed', 'This agent has not reported yet: it is waiting on its own background work.\n');
    ((waiting as unknown as { raw: Record<string, unknown> }).raw).summary_ends_in_waiting_note = true;
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskUpdated('task_1', { status: 'completed', end_time: 1797283729610 }),
      waiting,
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'reading the shell output'),
    ]);
    expect(subs[0].status).toBe('running');
    expect(subs[0].summary).toBeUndefined();
    expect(subs[0].endedAt).toBeUndefined();
    expect(subs[0].latest?.description).toBe('reading the shell output');
  });

  it('reopens a subagent through a waiting_on_agents notice that follows task_updated', () => {
    const waiting = taskNotification(TOOL_USE_ID, 'completed', 'Started two helpers');
    ((waiting as unknown as { raw: Record<string, unknown> }).raw).waiting_on_agents = true;
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskUpdated('task_1', { status: 'completed' }),
      waiting,
    ]);
    expect(subs[0].status).toBe('running');
  });

  it('shows the handback report, not the CLI\'s pointer to it, as the result', () => {
    const done = taskNotification(TOOL_USE_ID, 'completed', 'This agent\'s report was delivered to you as a message from "task_1" (its SubagentHandback call). Read it there; it is not repeated here.\n');
    ((done as unknown as { raw: Record<string, unknown> }).raw).handback_report = { text: 'omnifex-subagent printed, exit 0', toolUseId: 'toolu_h' };
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID), taskStarted(TOOL_USE_ID), done]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].summary).toBe('omnifex-subagent printed, exit 0');
    expect(subs[0].latest?.description).toBe('omnifex-subagent printed, exit 0');
  });

  it('marks failed on task_notification(status=failed)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskNotification(TOOL_USE_ID, 'failed', 'boom'),
    ]);
    expect(subs[0].status).toBe('failed');
  });

  it('marks completed when only a tool_result arrives (no task_notification)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'half way'),
      toolResult(TOOL_USE_ID),
    ]);
    expect(subs[0].status).toBe('completed');
  });

  it('marks failed when tool_result has is_error=true and no task_notification', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      toolResult(TOOL_USE_ID, true, 'crashed'),
    ]);
    expect(subs[0].status).toBe('failed');
  });

  it('task_notification status wins over tool_result if both are present', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      toolResult(TOOL_USE_ID, true), // would imply failed
      taskNotification(TOOL_USE_ID, 'completed', 'actually fine'),
    ]);
    expect(subs[0].status).toBe('completed');
  });

  it('background dispatch (run_in_background=true) stays running on the synchronous ACK tool_result', () => {
    // The CLI fires an immediate "Async agent launched" tool_result for a
    // background dispatch: an ACK, not completion.
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose', true),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully. agentId: x'),
    ]);
    expect(subs[0].status).toBe('running');
  });

  it('background dispatch flips to completed when task_notification(status=completed) arrives', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose', true),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully'),
      taskNotification(TOOL_USE_ID, 'completed', 'all good'),
    ]);
    expect(subs[0].status).toBe('completed');
  });

  describe('implicit background dispatch (CLI >= 2.1.232)', () => {
    // 2.1.232 backgrounds non-teammate agent spawns by default; the dispatch input
    // carries no flag, so only the result side signals it.
    function asyncLaunchedAck(
      toolUseId: string,
      opts: { enrichment?: boolean } = {},
    ): JsonlNode {
      const node = toolResult(
        toolUseId,
        false,
        'Async agent launched successfully. (This tool result is internal metadata — never quote or paste any part of it, including the agentId below, into a user-facing reply.)\nagentId: agent_x',
      ) as unknown as { raw: Record<string, unknown> };
      if (opts.enrichment) {
        node.raw.toolUseResult = {
          isAsync: true,
          status: 'async_launched',
          agentId: 'agent_x',
          description: 'Audit',
          resolvedModel: 'claude-opus-5',
        };
      }
      return node as unknown as JsonlNode;
    }

    it('stays running on an async_launched ACK carrying the toolUseResult enrichment', () => {
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        asyncLaunchedAck(TOOL_USE_ID, { enrichment: true }),
      ]);
      expect(subs[0].status).toBe('running');
      expect(subs[0].isBackground).toBe(true);
    });

    it('stays running on the bare ACK text when the enrichment is absent (live stream)', () => {
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        asyncLaunchedAck(TOOL_USE_ID),
      ]);
      expect(subs[0].status).toBe('running');
      expect(subs[0].isBackground).toBe(true);
    });

    it('stays running when the ACK text arrives as a content-block array', () => {
      // 2.1.232 persists the ACK as `content: [{type:'text', …}]`, not a bare string.
      const node = toolResult(TOOL_USE_ID, false) as unknown as { raw: any };
      node.raw.message.content[0].content = [
        { type: 'text', text: 'Async agent launched successfully. (This tool result is internal metadata …)' },
      ];
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        node as unknown as JsonlNode,
      ]);
      expect(subs[0].status).toBe('running');
      expect(subs[0].isBackground).toBe(true);
    });

    it('still flips to completed when the task_notification arrives', () => {
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        asyncLaunchedAck(TOOL_USE_ID, { enrichment: true }),
        taskNotification(TOOL_USE_ID, 'completed', 'all good'),
      ]);
      expect(subs[0].status).toBe('completed');
    });

    it('an errored launch still fails the row', () => {
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        toolResult(TOOL_USE_ID, true, 'Async agent launch failed'),
      ]);
      expect(subs[0].status).toBe('failed');
    });

    it('a genuine foreground agent result still closes the row', () => {
      const subs = deriveSubagents([
        agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose'),
        toolResult(TOOL_USE_ID, false, 'Here is the full report the agent returned.'),
      ]);
      expect(subs[0].status).toBe('completed');
    });
  });

  describe('Bash run_in_background (generalized background detection)', () => {
    function bashBackground(id: string, description = 'Build something'): JsonlNode {
      return {
        kind: 'assistant', sessionId: '', receivedAt: '',
        raw: {
          type: 'assistant',
          message: {
            role: 'assistant',
            content: [
              {
                type: 'tool_use',
                id,
                name: 'Bash',
                input: {
                  command: 'docker build ...',
                  description,
                  run_in_background: true,
                },
              },
            ],
          },
        },
      } as unknown as JsonlNode;
    }

    function bashForeground(id: string): JsonlNode {
      return {
        kind: 'assistant', sessionId: '', receivedAt: '',
        raw: {
          type: 'assistant',
          message: {
            role: 'assistant',
            content: [
              {
                type: 'tool_use',
                id,
                name: 'Bash',
                input: { command: 'ls', description: 'list files' },
              },
            ],
          },
        },
      } as unknown as JsonlNode;
    }

    it('registers a running subagent from a Bash run_in_background tool_use alone (before task_started fires)', () => {
      const subs = deriveSubagents([bashBackground(TOOL_USE_ID, 'Build DMG')]);
      expect(subs).toHaveLength(1);
      expect(subs[0].toolUseId).toBe(TOOL_USE_ID);
      expect(subs[0].status).toBe('running');
      expect(subs[0].isBackground).toBe(true);
      expect(subs[0].description).toBe('Build DMG');
    });

    it('foreground Bash tool_use does not register a subagent', () => {
      const subs = deriveSubagents([bashForeground(TOOL_USE_ID)]);
      expect(subs).toHaveLength(0);
    });

    it('Bash run_in_background stays running on the synchronous ACK tool_result', () => {
      const subs = deriveSubagents([
        bashBackground(TOOL_USE_ID, 'Build DMG'),
        toolResult(TOOL_USE_ID, false, 'Async agent launched successfully. agentId: x'),
      ]);
      expect(subs[0].status).toBe('running');
    });

    it('Bash run_in_background flips to completed via task_notification', () => {
      const subs = deriveSubagents([
        bashBackground(TOOL_USE_ID, 'Build DMG'),
        toolResult(TOOL_USE_ID, false, 'Async agent launched'),
        taskNotification(TOOL_USE_ID, 'completed', 'build done'),
      ]);
      expect(subs[0].status).toBe('completed');
    });

    it('Bash run_in_background stays running when the parent advances past the result without a notification', () => {
      // A backgrounded shell outlives the turn that launched it; it closes on its own
      // carrier.
      const subs = deriveSubagents([
        bashBackground(TOOL_USE_ID, 'Build DMG'),
        toolResult(TOOL_USE_ID, false, 'Async agent launched'),
        { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'awaiting' } } as any,
        { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'next' }] } } } as any,
      ]);
      expect(subs[0].status).toBe('running');
      expect(subs[0].closureSource).toBeUndefined();
    });

    it('Bash run_in_background stays running while the result event is the latest (live awaiting)', () => {
      const subs = deriveSubagents([
        bashBackground(TOOL_USE_ID, 'Build DMG'),
        toolResult(TOOL_USE_ID, false, 'Async agent launched'),
        { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'awaiting' } } as any,
      ]);
      expect(subs[0].status).toBe('running');
    });

    it('Bash run_in_background with is_error=true on the ACK still flips to failed', () => {
      const subs = deriveSubagents([
        bashBackground(TOOL_USE_ID, 'Build DMG'),
        toolResult(TOOL_USE_ID, true, 'spawn failed'),
      ]);
      expect(subs[0].status).toBe('failed');
    });
  });

  it('background dispatch with is_error=true on the ACK still flips to failed (dispatch itself errored)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Audit', 'general-purpose', true),
      toolResult(TOOL_USE_ID, true, 'spawn failed'),
    ]);
    expect(subs[0].status).toBe('failed');
  });

  it('background dispatch stays running when a result fires and the parent moves on without task_notification', () => {
    // Since 2.1.232 every agent spawn is backgrounded by default, so the parent
    // moving on proves nothing.
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Verify', 'general-purpose', true),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully'),
      { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'awaiting' } } as any,
      { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'next prompt' }] } } } as any,
    ]);
    expect(subs[0].status).toBe('running');
    expect(subs[0].closureSource).toBeUndefined();
  });

  it('a backgrounded agent stays running after its parent turn ends (CLI >=2.1.232 launches async)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Adversarial pre-push review', 'general-purpose', false),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully. (This tool result is internal metadata.)'),
      { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'dispatched' } } as any,
      taskProgress(TOOL_USE_ID, 'Reviewing the diff'),
    ]);
    expect(subs[0].status).toBe('running');
    expect(subs[0].isBackground).toBe(true);
  });

  it('background dispatch stays running while the result event is the latest message (live awaiting)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Verify', 'general-purpose', true),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully'),
      { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'awaiting' } } as any,
    ]);
    expect(subs[0].status).toBe('running');
  });

  it('foreground subagents also receive completed_inferred when the parent advances past their dispatch', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Verify', 'Explore', false),
      { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'huh' } } as any,
      { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'next' }] } } } as any,
    ]);
    expect(subs[0].status).toBe('completed_inferred');
    expect(subs[0].closureSource).toBe('parent_result');
  });

  it('background dispatch with task_notification(completed) is not abandoned even if more messages follow', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Verify', 'general-purpose', true),
      toolResult(TOOL_USE_ID, false, 'Async agent launched'),
      taskNotification(TOOL_USE_ID, 'completed'),
      { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success', result: 'done' } } as any,
      { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'next' }] } } } as any,
    ]);
    expect(subs[0].status).toBe('completed');
  });

  it('leaves the subagent running when no tool_result and no notification', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'still going'),
    ]);
    expect(subs[0].status).toBe('running');
  });

  it('handles two parallel subagents as distinct entries', () => {
    const msgs: JsonlNode[] = [
      agentToolUse(TOOL_USE_ID, 'First', 'Explore'),
      agentToolUse(TOOL_USE_ID_2, 'Second', 'Plan'),
      taskStarted(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID_2, 'task_2'),
      taskProgress(TOOL_USE_ID, 'A step'),
      taskProgress(TOOL_USE_ID_2, 'B step'),
      taskNotification(TOOL_USE_ID, 'completed', 'first done'),
    ];
    const subs = deriveSubagents(msgs);
    expect(subs).toHaveLength(2);
    const first = subs.find((s) => s.toolUseId === TOOL_USE_ID)!;
    const second = subs.find((s) => s.toolUseId === TOOL_USE_ID_2)!;
    expect(first.status).toBe('completed');
    expect(second.status).toBe('running');
    expect(first.agentType).toBe('Explore');
    expect(second.agentType).toBe('Plan');
  });

  it('creates a subagent even without a preceding parent tool_use (lifecycle-only)', () => {
    const subs = deriveSubagents([
      taskStarted(TOOL_USE_ID, 'task_x', 'Orphan task'),
      taskProgress(TOOL_USE_ID, 'working'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].description).toBe('Orphan task');
  });

  it('assigns a stable colorIndex per toolUseId', () => {
    const subs = deriveSubagents([agentToolUse(TOOL_USE_ID)]);
    expect(subs[0].colorIndex).toBe(colorIndexFor(TOOL_USE_ID));
  });
});

describe('applySubagentMeta — nested row labelling', () => {
  const dispatched = () =>
    deriveSubagents([agentToolUse(TOOL_USE_ID, 'Compare stream modules', 'general-purpose')]);

  it('labels a synthesised nested row with its own description', () => {
    const merged = applySubagentMeta(dispatched(), {
      [TOOL_USE_ID]: { agentId: 'a1e3', agentType: 'general-purpose', spawnDepth: 1 },
      toolu_child: {
        agentId: 'a0f9',
        agentType: 'general-purpose',
        description: 'Summarize subagentEvents.ts',
        parentAgentId: 'a1e3',
        spawnDepth: 2,
      },
    });
    const child = merged.find((s) => s.toolUseId === 'toolu_child');
    expect(child?.description).toBe('Summarize subagentEvents.ts');
  });

  it('gives a synthesised nested row the stats from its own task-notification', () => {
    // A nested agent's totals exist only in its <task-notification>, which the main
    // stream receives with no row to attach to.
    const childXml = {
      kind: 'unknown', sessionId: '', receivedAt: '',
      raw: {
        type: 'queue-operation',
        operation: 'enqueue',
        content: [
          '<task-notification>',
          '<task-id>a0f93b41c3f3dd035</task-id>',
          '<tool-use-id>toolu_child</tool-use-id>',
          '<status>completed</status>',
          '<summary>Agent "Summarize subagentEvents.ts" finished</summary>',
          '<usage><subagent_tokens>38320</subagent_tokens><tool_uses>5</tool_uses><duration_ms>61259</duration_ms></usage>',
          '</task-notification>',
        ].join('\n'),
      },
    } as unknown as JsonlNode;

    const messages = [
      agentToolUse(TOOL_USE_ID, 'Compare stream modules', 'general-purpose'),
      childXml,
    ];
    const merged = applySubagentMeta(
      deriveSubagents(messages),
      {
        [TOOL_USE_ID]: { agentId: 'a1e3', spawnDepth: 1 },
        toolu_child: {
          agentId: 'a0f9',
          description: 'Summarize subagentEvents.ts',
          parentAgentId: 'a1e3',
          spawnDepth: 2,
        },
      },
      notificationStatsByToolUse(messages),
    );
    const child = merged.find((s) => s.toolUseId === 'toolu_child');
    expect(child?.status).toBe('completed');
    expect(child?.latest?.totalTokens).toBe(38320);
    expect(child?.latest?.toolUses).toBe(5);
    expect(child?.latest?.durationMs).toBe(61259);
  });

  it('falls back to the parent description when the sidecar has none', () => {
    const merged = applySubagentMeta(dispatched(), {
      [TOOL_USE_ID]: { agentId: 'a1e3', spawnDepth: 1 },
      toolu_child: { agentId: 'a0f9', parentAgentId: 'a1e3', spawnDepth: 2 },
    });
    const child = merged.find((s) => s.toolUseId === 'toolu_child');
    expect(child?.description).toBe('Compare stream modules');
  });
});

describe('XML task-notification (queue-operation / attachment)', () => {
  // Background Bash completion arrives as XML in a queue-operation enqueue (live)
  // or an attachment.queued_command (replay), not a structured task_notification.

  function bashBg(id: string, description = 'verify gate'): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id,
              name: 'Bash',
              input: {
                command: 'node scripts/claude/verify.mjs',
                description,
                run_in_background: true,
              },
            },
          ],
        },
      },
    } as unknown as JsonlNode;
  }

  function bgAck(toolUseId: string): JsonlNode {
    return toolResult(toolUseId, false, `Command running in background with ID: bg_${toolUseId}`);
  }

  function xmlBody(
    toolUseId: string,
    status: 'completed' | 'failed' = 'completed',
    summary = 'verify gate done',
    taskId = 'bgtask1',
  ): string {
    return [
      '<task-notification>',
      `<task-id>${taskId}</task-id>`,
      `<tool-use-id>${toolUseId}</tool-use-id>`,
      `<status>${status}</status>`,
      `<summary>${summary}</summary>`,
      '</task-notification>',
    ].join('\n');
  }

  function queueOp(toolUseId: string, status: 'completed' | 'failed' = 'completed', summary = 'verify gate done'): JsonlNode {
    return {
      kind: 'unknown', sessionId: '', receivedAt: '',
      raw: {
        type: 'queue-operation',
        operation: 'enqueue',
        content: xmlBody(toolUseId, status, summary),
      },
    } as unknown as JsonlNode;
  }

  function attachmentQueued(toolUseId: string, status: 'completed' | 'failed' = 'completed', summary = 'verify gate done'): JsonlNode {
    return {
      kind: 'unknown', sessionId: '', receivedAt: '',
      raw: {
        type: 'attachment',
        attachment: {
          type: 'queued_command',
          prompt: xmlBody(toolUseId, status, summary),
        },
      },
    } as unknown as JsonlNode;
  }

  it('does not close a row on a transcript notice the CLI marks as only waiting', () => {
    const waitingOp = queueOp(TOOL_USE_ID, 'completed', 'not reported yet');
    ((waitingOp as unknown as { raw: Record<string, unknown> }).raw).summary_ends_in_waiting_note = true;
    const waitingAtt = attachmentQueued(TOOL_USE_ID, 'completed', 'not reported yet');
    ((waitingAtt as unknown as { raw: { attachment: Record<string, unknown> } }).raw.attachment).summary_ends_in_waiting_note = true;
    for (const carrier of [waitingOp, waitingAtt]) {
      const subs = deriveSubagents([bashBg(TOOL_USE_ID, 'verify gate'), bgAck(TOOL_USE_ID), carrier]);
      expect(subs[0].status).toBe('running');
      expect(subs[0].summary).toBeUndefined();
    }
  });

  it('queue-operation enqueue with <task-notification> closes out the matching bg dispatch', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'verify gate'),
      bgAck(TOOL_USE_ID),
      queueOp(TOOL_USE_ID, 'completed', 'verify gate completed (exit 0)'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].summary).toBe('verify gate completed (exit 0)');
    expect(subs[0].events).toHaveLength(1);
    expect(subs[0].latest?.description).toBe('verify gate completed (exit 0)');
  });

  it('carries the <usage> run stats onto the closing progress entry', () => {
    // Since 2.1.232 this XML block is the only carrier of a subagent's run stats.
    const withUsage = [
      '<task-notification>',
      `<task-id>bgtask1</task-id>`,
      `<tool-use-id>${TOOL_USE_ID}</tool-use-id>`,
      '<status>completed</status>',
      '<summary>Agent "Summarize subagentEvents.ts" finished</summary>',
      '<usage><subagent_tokens>33770</subagent_tokens><tool_uses>5</tool_uses><duration_ms>54278</duration_ms></usage>',
      '</task-notification>',
    ].join('\n');
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'summarize'),
      bgAck(TOOL_USE_ID),
      {
        kind: 'unknown', sessionId: '', receivedAt: '',
        raw: { type: 'queue-operation', operation: 'enqueue', content: withUsage },
      } as unknown as JsonlNode,
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].latest?.totalTokens).toBe(33770);
    expect(subs[0].latest?.toolUses).toBe(5);
    expect(subs[0].latest?.durationMs).toBe(54278);
  });

  it('re-attaches a resumed agent notification by task-id when the tool-use-id is new', () => {
    // A SendMessage resume keys the next notification to the SendMessage's
    // tool_use_id; its <task-id> is the original agent's, and its usage is a
    // running total.
    const xml = (toolUseId: string, tokens: number, tools: number, ms: number) =>
      ({
        kind: 'unknown', sessionId: '', receivedAt: '',
        raw: {
          type: 'queue-operation',
          operation: 'enqueue',
          content: [
            '<task-notification>',
            '<task-id>a1e3d9ab18183b8f2</task-id>',
            `<tool-use-id>${toolUseId}</tool-use-id>`,
            '<status>completed</status>',
            '<summary>Agent "Compare subagent stream modules" finished</summary>',
            `<usage><subagent_tokens>${tokens}</subagent_tokens><tool_uses>${tools}</tool_uses><duration_ms>${ms}</duration_ms></usage>`,
            '</task-notification>',
          ].join('\n'),
        },
      }) as unknown as JsonlNode;

    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'compare'),
      bgAck(TOOL_USE_ID),
      xml(TOOL_USE_ID, 34206, 3, 16723),
      xml('toolu_sendmessage_id', 57661, 8, 106180),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].latest?.totalTokens).toBe(57661);
    expect(subs[0].latest?.toolUses).toBe(8);
    expect(subs[0].latest?.durationMs).toBe(106180);
  });

  describe('resuming a finished agent (SendMessage)', () => {
    // The signal is the SendMessage result's `toolUseResult.resumedAgentId`.
    const AGENT_ID = 'a65a69b5b316a0611';

    function sendMessageResult(agentId: string, opts: { enrichment?: boolean } = {}): JsonlNode {
      const payload = JSON.stringify({
        success: true,
        message: `Resuming agent ${agentId.slice(0, 7)}`,
        resumedAgentId: agentId,
      });
      const node = {
        kind: 'user', userKind: 'tool-result', sessionId: '', receivedAt: '',
        raw: {
          type: 'user',
          message: {
            role: 'user',
            content: [
              { type: 'tool_result', tool_use_id: 'toolu_sendmessage', content: [{ type: 'text', text: payload }] },
            ],
          },
        },
      } as unknown as { raw: Record<string, unknown> };
      if (opts.enrichment) {
        node.raw.toolUseResult = { success: true, resumedAgentId: agentId };
      }
      return node as unknown as JsonlNode;
    }

    /** A finished row whose taskId is AGENT_ID. */
    const finished = () => [
      bashBg(TOOL_USE_ID, 'map sessions'),
      bgAck(TOOL_USE_ID),
      {
        kind: 'unknown', sessionId: '', receivedAt: '',
        raw: {
          type: 'queue-operation',
          operation: 'enqueue',
          content: [
            '<task-notification>',
            `<task-id>${AGENT_ID}</task-id>`,
            `<tool-use-id>${TOOL_USE_ID}</tool-use-id>`,
            '<status>completed</status>',
            '<summary>Agent "map sessions" finished</summary>',
            '<usage><subagent_tokens>42632</subagent_tokens><tool_uses>5</tool_uses><duration_ms>53971</duration_ms></usage>',
            '</task-notification>',
          ].join('\n'),
        },
      } as unknown as JsonlNode,
    ];

    it('puts a completed row back to running', () => {
      const done = deriveSubagents(finished());
      expect(done[0].status).toBe('completed');

      const resumed = deriveSubagents([...finished(), sendMessageResult(AGENT_ID, { enrichment: true })]);
      expect(resumed).toHaveLength(1);
      expect(resumed[0].status).toBe('running');
      expect(resumed[0].endedAt).toBeUndefined();
      expect(resumed[0].closureSource).toBeUndefined();
    });

    it('detects the resume from the result text when the enrichment is absent', () => {
      const resumed = deriveSubagents([...finished(), sendMessageResult(AGENT_ID)]);
      expect(resumed[0].status).toBe('running');
    });

    it('closes again, with the resumed run\'s totals, when the next notification lands', () => {
      const subs = deriveSubagents([
        ...finished(),
        sendMessageResult(AGENT_ID, { enrichment: true }),
        {
          kind: 'unknown', sessionId: '', receivedAt: '',
          raw: {
            type: 'queue-operation',
            operation: 'enqueue',
            content: [
              '<task-notification>',
              `<task-id>${AGENT_ID}</task-id>`,
              '<tool-use-id>toolu_sendmessage</tool-use-id>',
              '<status>completed</status>',
              '<summary>Agent "map sessions" finished</summary>',
              '<usage><subagent_tokens>56192</subagent_tokens><tool_uses>11</tool_uses><duration_ms>182029</duration_ms></usage>',
              '</task-notification>',
            ].join('\n'),
          },
        } as unknown as JsonlNode,
      ]);
      expect(subs).toHaveLength(1);
      expect(subs[0].status).toBe('completed');
      expect(subs[0].latest?.totalTokens).toBe(56192);
    });

    it('is not closed by a parent result that predates the resume', () => {
      const subs = deriveSubagents([
        bashBg(TOOL_USE_ID, 'map sessions'),
        bgAck(TOOL_USE_ID),
        { kind: 'cli-stream-result', sessionId: '', receivedAt: '', raw: { type: 'result', subtype: 'success' } } as any,
        ...finished().slice(2),
        sendMessageResult(AGENT_ID, { enrichment: true }),
        { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { content: [{ type: 'text', text: 'next' }] } } } as any,
      ]);
      expect(subs[0].status).toBe('running');
    });

    function structuredNotification(toolUseId: string): JsonlNode {
      return {
        kind: 'unknown', sessionId: '', receivedAt: '',
        raw: {
          type: 'system', subtype: 'task_notification', task_id: AGENT_ID, tool_use_id: toolUseId,
          status: 'completed', summary: 'Agent "map sessions" finished',
          usage: { total_tokens: 56192, tool_uses: 11, duration_ms: 182029 },
        },
      } as unknown as JsonlNode;
    }

    function resumedXml(): JsonlNode {
      return {
        kind: 'unknown', sessionId: '', receivedAt: '',
        raw: {
          type: 'queue-operation',
          operation: 'enqueue',
          content: [
            '<task-notification>',
            `<task-id>${AGENT_ID}</task-id>`,
            '<tool-use-id>toolu_sendmessage</tool-use-id>',
            '<status>completed</status>',
            '<summary>Agent "map sessions" finished</summary>',
            '</task-notification>',
          ].join('\n'),
        },
      } as unknown as JsonlNode;
    }

    it('closes the original row when the structured notification is keyed to the SendMessage', () => {
      const subs = deriveSubagents([
        ...finished(),
        sendMessageResult(AGENT_ID, { enrichment: true }),
        structuredNotification('toolu_sendmessage'),
        resumedXml(),
      ]);
      expect(subs).toHaveLength(1);
      expect(subs[0].toolUseId).toBe(TOOL_USE_ID);
      expect(subs[0].status).toBe('completed');
      expect(subs[0].latest?.totalTokens).toBe(56192);
    });

    it('records one final entry when the XML closes a run before its structured notification', () => {
      const subs = deriveSubagents([
        bashBg(TOOL_USE_ID, 'map sessions'),
        bgAck(TOOL_USE_ID),
        ...finished().slice(2),
        structuredNotification(TOOL_USE_ID),
      ]);
      const finals = subs[0].events.filter((e) => e.description === 'Agent "map sessions" finished');
      expect(finals).toHaveLength(1);
    });

    it('ignores a resume naming an agent we have no row for', () => {
      // SendMessage also addresses other Claude sessions (CLI 2.1.232's @-mention).
      const subs = deriveSubagents([...finished(), sendMessageResult('some-other-session', { enrichment: true })]);
      expect(subs).toHaveLength(1);
      expect(subs[0].status).toBe('completed');
    });
  });

  it('ignores an XML notification whose tool-use-id AND task-id are both unknown', () => {
    // Notifications routinely name tool_uses from earlier turns.
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'compare'),
      bgAck(TOOL_USE_ID),
      queueOp('toolu_never_seen', 'completed', 'from another turn'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe('running');
  });

  it('closes cleanly when the XML carries no <usage> block', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'verify gate'),
      bgAck(TOOL_USE_ID),
      queueOp(TOOL_USE_ID, 'completed', 'verify gate done'),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].latest?.totalTokens).toBeUndefined();
  });

  it('attachment(queued_command) carrying <task-notification> closes out the matching bg dispatch', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID, 'verify gate'),
      bgAck(TOOL_USE_ID),
      attachmentQueued(TOOL_USE_ID, 'completed', 'verify gate done'),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].summary).toBe('verify gate done');
  });

  it('XML <status>failed</status> maps to failed', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID),
      bgAck(TOOL_USE_ID),
      queueOp(TOOL_USE_ID, 'failed', 'exit 1'),
    ]);
    expect(subs[0].status).toBe('failed');
  });

  it('XML for an unknown tool_use_id is ignored (no orphan subagent fabricated)', () => {
    const subs = deriveSubagents([queueOp('toolu_never_seen', 'completed', 'whatever')]);
    expect(subs).toHaveLength(0);
  });

  it('structured task_notification arriving first wins over a later XML one', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID),
      bgAck(TOOL_USE_ID),
      taskNotification(TOOL_USE_ID, 'completed', 'structured summary'),
      queueOp(TOOL_USE_ID, 'failed', 'xml says failed but structured already won'),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].summary).toBe('structured summary');
  });

  it('structured task_notification arriving after XML still wins (structured is most authoritative)', () => {
    const subs = deriveSubagents([
      bashBg(TOOL_USE_ID),
      bgAck(TOOL_USE_ID),
      queueOp(TOOL_USE_ID, 'completed', 'xml summary'),
      taskNotification(TOOL_USE_ID, 'failed', 'structured wins'),
    ]);
    expect(subs[0].status).toBe('failed');
    expect(subs[0].summary).toBe('structured wins');
  });
});

describe('clearCompleted', () => {
  it('drops completed and failed, keeps running', () => {
    const subs = [
      { toolUseId: 'a', status: 'running' } as any,
      { toolUseId: 'b', status: 'completed' } as any,
      { toolUseId: 'c', status: 'failed' } as any,
    ];
    const out = clearCompleted(subs);
    expect(out).toHaveLength(1);
    expect(out[0].toolUseId).toBe('a');
  });
});

describe('hasRunningSubagent', () => {
  it('returns true for any running subagent regardless of isBackground flag', () => {
    expect(hasRunningSubagent([{ status: 'running' } as any])).toBe(true);
    expect(hasRunningSubagent([{ status: 'running', isBackground: true } as any])).toBe(true);
    expect(hasRunningSubagent([{ status: 'running', isBackground: false } as any])).toBe(true);
  });

  it('returns false when no subagents are running', () => {
    expect(hasRunningSubagent([
      { status: 'completed', isBackground: true } as any,
      { status: 'failed' } as any,
      { status: 'abandoned', isBackground: true } as any,
    ])).toBe(false);
  });

  it('returns false on empty input', () => {
    expect(hasRunningSubagent([])).toBe(false);
  });
});

describe('task_updated handling (CliTaskUpdatedMessage patch application)', () => {
  it('applies is_backgrounded: true to a running subagent', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskUpdated('task_1', { is_backgrounded: true }),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].isBackground).toBe(true);
    expect(subs[0].status).toBe('running');
  });

  it('updates description from patch.description', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'initial desc'),
      taskStarted(TOOL_USE_ID, 'task_1', 'initial desc'),
      taskUpdated('task_1', { description: 'updated desc' }),
    ]);
    expect(subs[0].description).toBe('updated desc');
  });

  it('terminates a running subagent via patch.status = "completed"', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskUpdated('task_1', { status: 'completed' }),
    ]);
    expect(subs[0].status).toBe('completed');
  });

  it('maps patch.status = "killed" to failed status', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskUpdated('task_1', { status: 'killed' }),
    ]);
    expect(subs[0].status).toBe('failed');
  });

  it('exposes patch.error on the resulting Subagent shape', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskUpdated('task_1', { status: 'failed', error: 'subagent crashed' }),
    ]);
    expect(subs[0].status).toBe('failed');
    expect(subs[0].error).toBe('subagent crashed');
  });

  it('does NOT override a TaskNotification terminal status', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskNotification(TOOL_USE_ID, 'completed', 'good'),
      taskUpdated('task_1', { status: 'failed', error: 'late conflict' }),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].closureSource).toBe('task_notification');
  });

  it('still applies is_backgrounded after TaskNotification (mid-flight metadata is non-conflicting)', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskNotification(TOOL_USE_ID, 'completed'),
      taskUpdated('task_1', { is_backgrounded: true }),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].isBackground).toBe(true);
  });

  it('is a no-op when task_id matches no dispatched subagent (no orphan creation)', () => {
    const subs = deriveSubagents([
      taskUpdated('task_unknown', { is_backgrounded: true, status: 'completed' }),
    ]);
    expect(subs).toHaveLength(0);
  });

  it('sets endedAt from patch.end_time (unix ms) when terminating', () => {
    const endTimeMs = Date.UTC(2026, 4, 13, 12, 0, 0); // 2026-05-13T12:00:00Z
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'task_1'),
      taskUpdated('task_1', { status: 'completed', end_time: endTimeMs }),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].endedAt).toBe(new Date(endTimeMs).toISOString());
  });
});

// Real-transcript sanity check — skipped if the (untracked) fixture isn't present.
const FIXTURE = path.resolve(process.cwd(), 'session_json/test_session.json');
describe.skipIf(!fs.existsSync(FIXTURE))('deriveSubagents with real transcript', () => {
  it('extracts exactly one completed Explore subagent from test_session.json', () => {
    const raw = fs.readFileSync(FIXTURE, 'utf-8');
    const transcript = JSON.parse(raw) as { output: JsonlNode[] };
    const subs = deriveSubagents(transcript.output);
    expect(subs).toHaveLength(1);
    const s = subs[0];
    expect(s.agentType).toBe('Explore');
    expect(s.status).toBe('completed');
    expect(s.events.length).toBeGreaterThan(20); // many task_progress events in the recording
    expect(s.latest?.toolUses).toBe(29);
  });
});

describe('forwarded subagent text (--forward-subagent-text)', () => {
  function forwardedAssistantText(parentToolUseId: string, text: string): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        parent_tool_use_id: parentToolUseId,
        message: {
          role: 'assistant',
          model: 'claude-haiku-4-5-20251001',
          content: [{ type: 'text', text }],
        },
      },
    } as unknown as JsonlNode;
  }

  // A forwarded frame's parent_tool_use_id is the only carrier of who owns the
  // task; task_started says `owned_by_subagent: true` but never the owner.
  function forwardedAssistantToolUse(parentToolUseId: string, toolUseId: string, description: string): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        parent_tool_use_id: parentToolUseId,
        message: {
          role: 'assistant',
          content: [{ type: 'tool_use', id: toolUseId, name: 'Bash', input: { command: 'sleep 40', description, run_in_background: true } }],
        },
      },
    } as unknown as JsonlNode;
  }

  function ownedTaskStarted(toolUseId: string, taskId: string, description: string): JsonlNode {
    return {
      kind: 'unknown', sessionId: '', receivedAt: '',
      raw: {
        type: 'system',
        subtype: 'task_started',
        task_id: taskId,
        owned_by_subagent: true,
        tool_use_id: toolUseId,
        description,
        task_type: 'local_bash',
      },
    } as unknown as JsonlNode;
  }

  // CLI 2.1.295 announces every foreground Bash a subagent runs as a task too,
  // started and notified 20 ms apart.
  it('draws no row for a shell a subagent ran in the foreground', () => {
    const fgShell = (id: string, taskId: string, description: string): JsonlNode[] => [
      { kind: 'unknown', sessionId: '', receivedAt: '', raw: {
        type: 'system', subtype: 'task_started', task_id: taskId, owned_by_subagent: true,
        tool_use_id: id, description, is_backgrounded: false, task_type: 'local_bash',
      } } as unknown as JsonlNode,
      { kind: 'unknown', sessionId: '', receivedAt: '', raw: {
        type: 'system', subtype: 'task_notification', task_id: taskId, tool_use_id: id,
        status: 'completed', output_file: '', summary: description,
      } } as unknown as JsonlNode,
    ];
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Subagent progress bar demo', 'general-purpose', false),
      forwardedAssistantToolUse(TOOL_USE_ID, TOOL_USE_ID_2, 'Count lines'),
      ...fgShell(TOOL_USE_ID_2, 'b2018tjei', 'Count lines'),
    ]);
    expect(subs.map((s) => s.toolUseId)).toEqual([TOOL_USE_ID]);
  });

  it('nests a subagent-owned background task under the agent that started it', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'probe owner', 'general-purpose', false),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully.'),
      forwardedAssistantToolUse(TOOL_USE_ID, TOOL_USE_ID_2, 'Sleep 40 seconds in background'),
      ownedTaskStarted(TOOL_USE_ID_2, 'bnncsuaov', 'Sleep 40 seconds in background'),
    ]);
    expect(subs).toHaveLength(2);
    const owner = subs.find((s) => s.toolUseId === TOOL_USE_ID);
    const owned = subs.find((s) => s.toolUseId === TOOL_USE_ID_2);
    expect(owned?.parentToolUseId).toBe(TOOL_USE_ID);
    expect(owned?.colorIndex).toBe(owner?.colorIndex);
    expect(subs[0].toolUseId).toBe(TOOL_USE_ID);
    expect(subs[1].toolUseId).toBe(TOOL_USE_ID_2);
  });

  it('nests an owned task even when task_started arrives before the frame naming its owner', () => {
    // The engine's resolver buffers frames per parent chain, so the subagent's
    // task_started reaches the renderer first.
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'probe owner', 'general-purpose', false),
      toolResult(TOOL_USE_ID, false, 'Async agent launched successfully.'),
      ownedTaskStarted(TOOL_USE_ID_2, 'bnncsuaov', 'Sleep 40 seconds in background'),
      forwardedAssistantToolUse(TOOL_USE_ID, TOOL_USE_ID_2, 'Sleep 40 seconds in background'),
    ]);
    expect(subs.find((s) => s.toolUseId === TOOL_USE_ID_2)?.parentToolUseId).toBe(TOOL_USE_ID);
  });

  it('leaves an owned task at top level when its owner was never dispatched', () => {
    const subs = deriveSubagents([
      forwardedAssistantToolUse('toolu_MISSING_OWNER', TOOL_USE_ID_2, 'Sleep 40 seconds in background'),
      ownedTaskStarted(TOOL_USE_ID_2, 'bnncsuaov', 'Sleep 40 seconds in background'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].toolUseId).toBe(TOOL_USE_ID_2);
    expect(subs[0].colorIndex).toBeGreaterThanOrEqual(0);
  });

  function forwardedAssistantThinking(parentToolUseId: string, thinking: string): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        parent_tool_use_id: parentToolUseId,
        message: {
          role: 'assistant',
          model: 'claude-haiku-4-5-20251001',
          content: [{ type: 'thinking', thinking, signature: 'sig' }],
        },
      },
    } as unknown as JsonlNode;
  }

  it('surfaces forwarded assistant text as the latest progress entry on the dispatched row', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      forwardedAssistantText(TOOL_USE_ID, 'Scanning the auth module for the bug now.'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].latest?.description).toBe('Scanning the auth module for the bug now.');
    expect(subs[0].status).toBe('running');
  });

  it('keeps the running usage tally from the last task_progress when text arrives', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskProgress(TOOL_USE_ID, 'working', { total_tokens: 5000, tool_uses: 3, duration_ms: 9000 }),
      forwardedAssistantText(TOOL_USE_ID, 'Found it — patching.'),
    ]);
    expect(subs[0].latest?.description).toBe('Found it — patching.');
    expect(subs[0].latest?.totalTokens).toBe(5000);
    expect(subs[0].latest?.toolUses).toBe(3);
  });

  it('falls back to thinking content when the forwarded message has no text block', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      forwardedAssistantThinking(TOOL_USE_ID, 'The user wants a summary of the diff.'),
    ]);
    expect(subs[0].latest?.description).toBe('The user wants a summary of the diff.');
  });

  it('ignores forwarded text after the row reached a terminal status', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID),
      taskNotification(TOOL_USE_ID, 'completed', 'all done'),
      forwardedAssistantText(TOOL_USE_ID, 'late straggler'),
    ]);
    expect(subs[0].status).toBe('completed');
    expect(subs[0].latest?.description).not.toBe('late straggler');
  });

  it('ignores forwarded text with no matching dispatch', () => {
    const subs = deriveSubagents([
      forwardedAssistantText('toolu_never_dispatched', 'orphan'),
    ]);
    expect(subs).toHaveLength(0);
  });
});

// CLI 2.1.265 forked skills run as a `local_agent` but are dispatched by a
// `Skill` tool_use.
describe('forked skills (context: fork, CLI >= 2.1.265)', () => {
  const SKILL_ID = 'toolu_SKILL_1';

  function skillToolUse(id: string, skill = 'forkprobe'): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        message: {
          role: 'assistant',
          content: [{ type: 'tool_use', id, name: 'Skill', input: { skill } }],
        },
      },
    } as unknown as JsonlNode;
  }

  /** The fork kickoff prompt — the only evidence that a Skill call forked. */
  function forkKickoff(parentToolUseId: string, subagentType = 'general-purpose'): JsonlNode {
    return {
      kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '',
      raw: {
        type: 'user',
        message: { role: 'user', content: [{ type: 'text', text: 'Base directory for this skill: /x' }] },
        parent_tool_use_id: parentToolUseId,
        subagent_type: subagentType,
        task_description: 'Use when the user says forkprobe.',
      },
    } as unknown as JsonlNode;
  }

  function forkText(parentToolUseId: string, text: string): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        parent_tool_use_id: parentToolUseId,
        message: { role: 'assistant', content: [{ type: 'text', text }] },
      },
    } as unknown as JsonlNode;
  }

  it('creates a row for a Skill tool_use that forked', () => {
    const subs = deriveSubagents([skillToolUse(SKILL_ID), forkKickoff(SKILL_ID)]);
    expect(subs).toHaveLength(1);
    expect(subs[0].toolUseId).toBe(SKILL_ID);
    expect(subs[0].description).toBe('forkprobe');
    expect(subs[0].agentType).toBe('general-purpose');
    expect(subs[0].status).toBe('running');
  });

  // A plain skill runs inline: no kickoff prompt, no forwarded frames, no
  // closing tool_result.
  it('creates no row for a Skill tool_use that did not fork', () => {
    expect(deriveSubagents([skillToolUse(SKILL_ID)])).toHaveLength(0);
  });

  it('attaches forwarded narration to the row', () => {
    const subs = deriveSubagents([
      skillToolUse(SKILL_ID),
      forkKickoff(SKILL_ID),
      forkText(SKILL_ID, 'Reading the manifest.'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].latest?.description).toBe('Reading the manifest.');
  });

  it("closes the row on the Skill's tool_result", () => {
    const subs = deriveSubagents([
      skillToolUse(SKILL_ID),
      forkKickoff(SKILL_ID),
      forkText(SKILL_ID, 'Reading the manifest.'),
      toolResult(SKILL_ID),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe('completed');
  });
});

// `ambient` (CLI 2.1.270): tasks hosts should exclude from activity indicators.
describe('countActiveSubagents', () => {
  it('counts running, non-ambient subagents', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'real work'),
      taskStarted(TOOL_USE_ID, 'task_1', 'real work', { ambient: false }),
      agentToolUse(TOOL_USE_ID_2, 'live-update watcher'),
      taskStarted(TOOL_USE_ID_2, 'task_2', 'live-update watcher', { ambient: true }),
    ]);
    expect(countActiveSubagents(subs)).toBe(1);
  });

  it('still renders the ambient row — it is hidden from the COUNT, not the bar', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID_2, 'live-update watcher'),
      taskStarted(TOOL_USE_ID_2, 'task_2', 'live-update watcher', { ambient: true }),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].ambient).toBe(true);
  });

  it('treats a task_started with no ambient field as activity', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'work'),
      taskStarted(TOOL_USE_ID),
    ]);
    expect(countActiveSubagents(subs)).toBe(1);
  });

  it('counts nothing for an empty list', () => {
    expect(countActiveSubagents([])).toBe(0);
  });

  it('does not count a completed non-ambient subagent', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'work'),
      taskStarted(TOOL_USE_ID),
      taskNotification(TOOL_USE_ID, 'completed'),
    ]);
    expect(countActiveSubagents(subs)).toBe(0);
  });
});

// CLI 2.1.292 stamps every forwarded subagent frame with `agent_id`, unchanged
// across a SendMessage resume.
describe('forwarded frames carry agent_id (CLI >= 2.1.292)', () => {
  function frame(
    parentToolUseId: string,
    agentId: string | undefined,
    text: string,
    model = 'claude-opus-5-5',
  ): JsonlNode {
    return {
      kind: 'assistant', sessionId: '', receivedAt: '',
      raw: {
        type: 'assistant',
        parent_tool_use_id: parentToolUseId,
        ...(agentId !== undefined ? { agent_id: agentId } : {}),
        message: { role: 'assistant', model, content: [{ type: 'text', text }] },
      },
    } as unknown as JsonlNode;
  }

  it('shows the model a running subagent is on, before any disk meta exists', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'a1'),
      frame(TOOL_USE_ID, 'a1', 'Reading.'),
    ]);
    expect(subs[0].status).toBe('running');
    expect(subs[0].model).toBe('claude-opus-5-5');
  });

  it('takes no model from a synthetic frame', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      frame(TOOL_USE_ID, 'a1', 'API error', '<synthetic>'),
    ]);
    expect(subs[0].model).toBeUndefined();
  });

  it('lets the disk meta model win once it arrives', () => {
    const subs = applySubagentMeta(
      deriveSubagents([agentToolUse(TOOL_USE_ID), frame(TOOL_USE_ID, 'a1', 'x')]),
      { [TOOL_USE_ID]: { model: 'claude-sonnet-5-5' } },
    );
    expect(subs[0].model).toBe('claude-sonnet-5-5');
  });

  it('routes narration by agent_id when parent_tool_use_id names no row', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'a1'),
      frame('toolu_SENDMESSAGE', 'a1', 'Picking up where I left off.'),
    ]);
    expect(subs).toHaveLength(1);
    expect(subs[0].latest?.description).toBe('Picking up where I left off.');
  });

  it('still drops a frame neither id can place', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID),
      taskStarted(TOOL_USE_ID, 'a1'),
      frame('toolu_elsewhere', 'a9', 'orphan'),
    ]);
    expect(subs[0].latest?.description).not.toBe('orphan');
  });

  describe('forwardedByAgentId', () => {
    it('indexes the newest model and narration per agent', () => {
      const idx = forwardedByAgentId([
        frame('toolu_N', 'a2', 'first', 'claude-haiku-4-5-20251001'),
        frame('toolu_N', 'a2', 'second', 'claude-haiku-4-5-20251001'),
        frame('toolu_X', undefined, 'no agent id'),
      ]);
      expect(idx).toEqual({ a2: { model: 'claude-haiku-4-5-20251001', text: 'second' } });
    });
  });

  it('gives a nested row its live model and narration', () => {
    const base = deriveSubagents([agentToolUse(TOOL_USE_ID), taskStarted(TOOL_USE_ID, 'a1')]);
    const live = forwardedByAgentId([frame('toolu_NESTED', 'a2', 'Grepping.', 'claude-haiku-4-5-20251001')]);
    const subs = applySubagentMeta(
      base,
      {
        [TOOL_USE_ID]: { agentId: 'a1' },
        toolu_NESTED: { agentId: 'a2', parentAgentId: 'a1', description: 'child' },
      },
      {},
      live,
    );
    const nested = subs.find((s) => s.toolUseId === 'toolu_NESTED');
    expect(nested?.model).toBe('claude-haiku-4-5-20251001');
    expect(nested?.latest?.description).toBe('Grepping.');
  });
});

// Session 707404a8 (CLI 2.1.334): a TaskStop'd background shell has no closing notice in the transcript,
// and a "didn't finish before the previous session ended" notice names only <task-id>. Both stayed running after a reload.
describe('closing rows the transcript can still prove are over', () => {
  const ack = (toolUseId: string, toolUseResult: Record<string, unknown>, text: string): JsonlNode => ({
    kind: 'user', userKind: 'tool-result', sessionId: '', receivedAt: '',
    raw: { type: 'user', toolUseResult, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolUseId, is_error: false, content: text }] } },
  }) as unknown as JsonlNode;
  const call = (id: string, name: string, input: Record<string, unknown>): JsonlNode => ({
    kind: 'assistant', sessionId: '', receivedAt: '',
    raw: { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } },
  }) as unknown as JsonlNode;
  const stopResult = (id: string, taskId: string, isError = false): JsonlNode => ({
    kind: 'user', userKind: 'tool-result', sessionId: '', receivedAt: '',
    raw: {
      type: 'user',
      ...(isError ? {} : { toolUseResult: { message: `Successfully stopped task: ${taskId}`, task_id: taskId, task_type: 'local_bash' } }),
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: isError, content: isError ? `<tool_use_error>No task found with ID: ${taskId}</tool_use_error>` : 'stopped' }] },
    },
  }) as unknown as JsonlNode;

  it('closes a background shell that TaskStop stopped', () => {
    const subs = deriveSubagents([
      call('toolu_sh', 'Bash', { command: 'pnpm exec vitest run', run_in_background: true }),
      ack('toolu_sh', { backgroundTaskId: 'bfbdjthfa' }, 'Command running in background with ID: bfbdjthfa.'),
      call('toolu_stop', 'TaskStop', { task_id: 'bfbdjthfa' }),
      stopResult('toolu_stop', 'bfbdjthfa'),
    ]);
    expect(subs.map((s) => [s.toolUseId, s.status, s.taskId])).toEqual([['toolu_sh', 'failed', 'bfbdjthfa']]);
  });

  it('leaves a row running when the TaskStop was refused', () => {
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Docs', 'general-purpose', true),
      ack(TOOL_USE_ID, { status: 'async_launched', agentId: 'a3cc' }, 'Async agent launched successfully.'),
      call('toolu_stop', 'TaskStop', { task_id: 'a3cc' }),
      stopResult('toolu_stop', 'a3cc', true),
    ]);
    expect(subs[0].status).toBe('running');
  });

  it('closes a background agent on the CLI\'s "previous session ended" notice, which names only its task id', () => {
    const notice = [
      '<task-notification>',
      '<task-id>aa66f92fe0c738cf3</task-id>',
      '<status>stopped</status>',
      '<summary>Background agent "Trace" didn\'t finish before the previous session ended</summary>',
      '</task-notification>',
    ].join('\n');
    const subs = deriveSubagents([
      agentToolUse(TOOL_USE_ID, 'Trace', 'general-purpose', true),
      ack(TOOL_USE_ID, { status: 'async_launched', agentId: 'aa66f92fe0c738cf3' }, 'Async agent launched successfully.'),
      { kind: 'unknown', sessionId: '', receivedAt: '', raw: { type: 'queue-operation', operation: 'enqueue', content: notice } } as unknown as JsonlNode,
    ]);
    expect(subs[0]).toMatchObject({ status: 'failed', taskId: 'aa66f92fe0c738cf3' });
    expect(subs[0].summary).toContain('previous session ended');
  });

  it('still invents no row from a task-id-only notice that matches nothing', () => {
    const notice = '<task-notification>\n<task-id>nobody</task-id>\n<status>stopped</status>\n</task-notification>';
    const subs = deriveSubagents([
      { kind: 'unknown', sessionId: '', receivedAt: '', raw: { type: 'queue-operation', operation: 'enqueue', content: notice } } as unknown as JsonlNode,
    ]);
    expect(subs).toEqual([]);
  });
});

describe('withoutLiveProcess', () => {
  const rows = () => deriveSubagents([
    agentToolUse(TOOL_USE_ID, 'Running one', 'general-purpose', true),
    agentToolUse(TOOL_USE_ID_2, 'Done one', 'general-purpose', true),
    { kind: 'unknown', sessionId: '', receivedAt: '', raw: { type: 'system', subtype: 'task_notification', task_id: 't2', tool_use_id: TOOL_USE_ID_2, status: 'completed', output_file: '', summary: 'ok' } } as unknown as JsonlNode,
  ]);

  it('shows a still-running row as abandoned once no CLI process holds the session', () => {
    expect(withoutLiveProcess(rows(), false).map((s) => s.status)).toEqual(['abandoned', 'completed']);
  });

  it('changes nothing while the process is live', () => {
    const subs = rows();
    expect(withoutLiveProcess(subs, true)).toBe(subs);
  });
});

describe('withLocalStops', () => {
  const rows = () => applySubagentMeta(deriveSubagents([
    agentToolUse(TOOL_USE_ID, 'Running one', 'general-purpose', true),
    { kind: 'unknown', sessionId: '', receivedAt: '', raw: { type: 'system', subtype: 'task_started', task_id: 'a1', tool_use_id: TOOL_USE_ID, description: 'Running one' } } as unknown as JsonlNode,
    agentToolUse(TOOL_USE_ID_2, 'Done one', 'general-purpose', true),
    { kind: 'unknown', sessionId: '', receivedAt: '', raw: { type: 'system', subtype: 'task_notification', task_id: 'a2', tool_use_id: TOOL_USE_ID_2, status: 'completed', output_file: '', summary: 'ok' } } as unknown as JsonlNode,
  ]), {});

  it('marks a running row whose stop the CLI accepted as stopped, unconfirmed', () => {
    expect(withLocalStops(rows(), new Set(['a1'])).map((s) => s.status)).toEqual(['stopped_unconfirmed', 'completed']);
  });

  it('leaves a status the CLI reported alone', () => {
    expect(withLocalStops(rows(), new Set(['a1', 'a2']))[1].status).toBe('completed');
  });

  it('returns the same array when nothing was stopped', () => {
    const subs = rows();
    expect(withLocalStops(subs, new Set())).toBe(subs);
  });
});
