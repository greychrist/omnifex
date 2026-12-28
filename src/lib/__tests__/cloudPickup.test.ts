import { describe, expect, it } from 'vitest';
import type { JsonlNode } from '@/types/jsonl';
import { classifyJsonlLine } from '../jsonlClassifier';
import { createDefaultConfig } from '../messageRenderingConfig';
import { transcriptItems } from '../transcriptItems';

let n = 0;
const rec = (r: Record<string, unknown>): JsonlNode =>
  classifyJsonlLine({ uuid: `u${++n}`, sessionId: 's', timestamp: '2026-12-28T06:55:33Z', ...r }) as JsonlNode;
const user = (content: string, over = {}) => rec({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: content }] }, ...over });
const prompt = (t: string) => user(t, { origin: { kind: 'human' } });

const url = 'https://claude.ai/code/session_01A';
const pickup = () => [
  user('This session is being continued from another machine. Application state may have changed. The updated working directory is /p', { isMeta: true }),
  rec({ type: 'system', subtype: 'informational', content: 'Session resumed' }),
  user('<local-command-caveat>x</local-command-caveat>', { isMeta: true }),
  user('<command-name>/rename</command-name>\n<command-message>rename</command-message>\n<command-args>Fix it</command-args>'),
  rec({ type: 'system', subtype: 'local_command', content: '<local-command-stdout>Session renamed to: Fix it</local-command-stdout>' }),
];

describe('a picked-up cloud session', () => {
  it('draws one divider, linked to the original, in place of the pickup records', () => {
    const items = transcriptItems([
      rec({ type: 'attachment', attachment: { type: 'remote_session_change', url } }),
      prompt('in the cloud'), ...pickup(), prompt('on the Mac'),
    ], createDefaultConfig(), 'standard');
    expect(items.map((i) => i.kind)).toEqual(['prompt', 'pickup', 'prompt']);
    expect(items[1]).toMatchObject({ kind: 'pickup', url });
  });

  it('has no link when the transcript names no cloud session', () => {
    const items = transcriptItems(pickup(), createDefaultConfig(), 'standard');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'pickup', url: null });
  });

  it('says on the divider when the branch did not come across', () => {
    const records = pickup();
    records[1] = rec({ type: 'system', subtype: 'informational', content: "Session resumed without branch: Couldn't check out branch 'claude/x'" });
    (records[0] as unknown as { raw: { gitBranch?: string } }).raw.gitBranch = 'main';
    const items = transcriptItems([prompt('in the cloud'), ...records], createDefaultConfig(), 'standard');
    expect(items.map((i) => i.kind)).toEqual(['prompt', 'pickup']);
    expect(items[1]).toMatchObject({ missingBranch: { name: 'claude/x', stayedOn: 'main' } });
  });

  it('keeps a rename the user typed later', () => {
    const later = user('<command-name>/rename</command-name>\n<command-message>rename</command-message>\n<command-args>Mine</command-args>');
    const items = transcriptItems([...pickup(), prompt('go'), later], createDefaultConfig(), 'standard');
    expect(items.map((i) => i.kind)).toEqual(['pickup', 'prompt', 'prompt']);
  });

  it('hides nothing in the expanded view', () => {
    const items = transcriptItems(pickup(), createDefaultConfig(), 'expanded');
    expect(items.map((i) => i.kind)).toContain('pickup');
    expect(items.length).toBeGreaterThan(2);
  });
});
