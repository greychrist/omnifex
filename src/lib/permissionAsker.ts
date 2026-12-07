import type { Subagent } from '@/lib/subagentStreams';

type AskerRow = Pick<Subagent, 'taskId' | 'description' | 'agentType'>;

export function permissionAsker(agentId: string | undefined, subagents: readonly AskerRow[]): string | null {
  if (!agentId) return null;
  const row = subagents.find((s) => s.taskId === agentId);
  return row?.description || row?.agentType || 'a subagent';
}

export function waitingBehind(queueSize: number): number {
  return Math.max(0, queueSize - 1);
}
