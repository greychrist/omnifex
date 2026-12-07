import { describe, it, expect } from 'vitest';
import { permissionAsker, waitingBehind } from '@/lib/permissionAsker';

const sub = (over: { taskId?: string; description?: string; agentType?: string }) =>
  ({ toolUseId: `tu-${over.taskId ?? 'x'}`, description: '', ...over });

describe('permissionAsker', () => {
  it('is null for a main-thread ask', () => {
    expect(permissionAsker(undefined, [sub({ taskId: 'a1', description: 'Security review' })])).toBeNull();
  });

  it("names the subagent by its Agent call's description", () => {
    expect(permissionAsker('a2', [
      sub({ taskId: 'a1', description: 'Security review' }),
      sub({ taskId: 'a2', description: 'Run repro command two', agentType: 'general-purpose' }),
    ])).toBe('Run repro command two');
  });

  it('falls back to the agent type when the description is empty', () => {
    expect(permissionAsker('a1', [sub({ taskId: 'a1', agentType: 'Explore' })])).toBe('Explore');
  });

  it('still says a subagent asked when no row matches', () => {
    expect(permissionAsker('a9', [])).toBe('a subagent');
  });
});

describe('waitingBehind', () => {
  it('counts the asks queued behind the card on screen', () => {
    expect(waitingBehind(3)).toBe(2);
    expect(waitingBehind(1)).toBe(0);
    expect(waitingBehind(0)).toBe(0);
  });
});
