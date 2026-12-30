import { describe, expect, it } from 'vitest';
import type { JsonlNode } from '@/types/jsonl';
import { appendCliRecord } from '../promptReconciliation';

const marker = (value: string, control: 'model' | 'effort' = 'model'): JsonlNode =>
  ({ kind: 'control-change', control, value, sessionId: 's1', receivedAt: '2026-12-30T07:20:24.901Z' });
const record = (content: string, uuid: string): JsonlNode => ({
  kind: 'user', userKind: 'local-command', sessionId: 's1', receivedAt: '2026-12-30T07:20:24.898Z',
  raw: { type: 'user', uuid, message: { role: 'user', content } } as never,
});
const echo = record('<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>claude-fable-5-2</command-args>', 'u-echo');
const stdout = (token: string) => record(`<local-command-stdout>Set model to \`${token}\`</local-command-stdout>`, 'u-out');
const typed: JsonlNode = {
  kind: 'user', userKind: 'prompt', sessionId: 's1', receivedAt: '2026-12-30T07:22:04.000Z',
  raw: { type: 'user', message: { role: 'user', content: 'next prompt' } } as never,
};

describe("a picker's model switch, once the CLI writes its own /model record", () => {
  it('leaves only the CLI record, above the prompt that flushed it', () => {
    const out = stdout('claude-fable-5-2');
    const after = [echo, out].reduce(appendCliRecord, [marker('claude-fable-5-2'), typed]);
    expect(after).toEqual([echo, out, typed]);
  });

  it('matches an alias pick on the model it resolved to', () => {
    const out = stdout('fable (claude-fable-5-2)');
    expect(appendCliRecord([marker('fable (claude-fable-5-2)')], out)).toEqual([out]);
  });

  it('keeps the marker until a result for that model arrives', () => {
    const m = marker('claude-fable-5-2');
    expect(appendCliRecord([m], echo)).toEqual([m, echo]);
    const other = stdout('opus (claude-opus-5-6)');
    expect(appendCliRecord([m], other)).toEqual([m, other]);
  });

  it('leaves other control markers alone', () => {
    const effort = marker('claude-fable-5-2', 'effort');
    const out = stdout('claude-fable-5-2');
    expect(appendCliRecord([effort], out)).toEqual([effort, out]);
  });
});
