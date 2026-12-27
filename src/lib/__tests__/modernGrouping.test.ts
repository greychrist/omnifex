import { describe, it, expect } from 'vitest';
import type { JsonlNode } from '@/types/jsonl';
import { renderCliReviewPrompt } from '../cliReviewPrompt';
import { createDefaultConfig } from '../messageRenderingConfig';
import { ALL_KIND_RECORDS, KIND_OF_RECORD } from './fixtures/allKindRecords';
import { buildModernItems, keepUnchangedItems, type ModernItem } from '../modernGrouping';

function prompt(text: string): JsonlNode {
  return { kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '', raw: { type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } } } as unknown as JsonlNode;
}

function assistant(blocks: unknown[]): JsonlNode {
  return {
    kind: 'assistant', sessionId: '', receivedAt: '',
    raw: { type: 'assistant', message: { role: 'assistant', content: blocks, stop_reason: null } },
  } as unknown as JsonlNode;
}

const thinking = (t: string) => assistant([{ type: 'thinking', thinking: t, signature: 's' }]);
const text = (t: string) => assistant([{ type: 'text', text: t }]);
const toolUse = (id: string, name: string, input: Record<string, unknown> = {}) =>
  assistant([{ type: 'tool_use', id, name, input }]);

function toolResult(id: string, content = 'ok', isError = false): JsonlNode {
  return {
    kind: 'user', userKind: 'tool-result', sessionId: '', receivedAt: '',
    raw: { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, ...(isError ? { is_error: true } : {}) }] } },
  } as unknown as JsonlNode;
}

function system(subtype: string): JsonlNode {
  return { kind: 'system', subtype, sessionId: '', receivedAt: '', raw: { type: 'system', subtype, content: 'x' } } as unknown as JsonlNode;
}

const kinds = (items: ModernItem[]) => items.map((i) => i.kind);

describe('buildModernItems', () => {
  it('turns prompt → work → answer into bubble, one chain of thought, prose', () => {
    const p = prompt('fix it');
    const th = thinking('look first');
    const bash = toolUse('t1', 'Bash', { command: 'ls' });
    const bashRes = toolResult('t1', 'a\nb');
    const read = toolUse('t2', 'Read', { file_path: '/x/y.ts' });
    const readRes = toolResult('t2');
    const answer = text('Done.');
    const items = buildModernItems([p, th, bash, bashRes, read, readRes, answer], createDefaultConfig());

    expect(kinds(items)).toEqual(['prompt', 'work', 'text']);
    const work = items[1];
    if (work.kind !== 'work') throw new Error('not work');
    expect(work.entries.map((e) => e.type)).toEqual(['thinking', 'tool', 'tool']);
    const [, bashEntry] = work.entries;
    if (bashEntry.type !== 'tool') throw new Error('not tool');
    expect(bashEntry.name).toBe('Bash');
    expect(bashEntry.resultNode).toBe(bashRes);
    expect(bashEntry.resultText).toBe('a\nb');
    expect(work.nodes).toEqual([th, bash, bashRes, read, readRes]);
  });

  it('leaves out the removed progress mod\'s reports and their results in old transcripts', () => {
    const p = prompt('fix it');
    const progress = toolUse('pr1', 'mcp__omnifex__progress', { done: 0, total: 3 });
    const progressRes = toolResult('pr1', 'Progress recorded.');
    const bash = toolUse('t1', 'Bash', { command: 'ls' });
    const bashRes = toolResult('t1');
    const items = buildModernItems([p, progress, progressRes, bash, bashRes], createDefaultConfig());

    expect(kinds(items)).toEqual(['prompt', 'work']);
    const work = items[1];
    if (work.kind !== 'work') throw new Error('not work');
    expect(work.entries.map((e) => e.type === 'tool' && e.name)).toEqual(['Bash']);
    expect(work.nodes).toEqual([bash, bashRes]);
  });

  it('draws nothing for a turn whose only work is a progress report', () => {
    const items = buildModernItems(
      [prompt('go'), toolUse('pr1', 'mcp__omnifex__progress', { done: 3, total: 3 }), toolResult('pr1', 'Progress recorded.'), text('Done.')],
      createDefaultConfig(),
    );
    expect(kinds(items)).toEqual(['prompt', 'text']);
  });

  it('pulls AskUserQuestion and ExitPlanMode out of the work, absorbing their results', () => {
    const ask = toolUse('q1', 'AskUserQuestion', { questions: [] });
    const askRes = toolResult('q1', 'The user answered');
    const plan = toolUse('p1', 'ExitPlanMode', { plan: '# P' });
    const planRes = toolResult('p1', 'approved');
    const items = buildModernItems([thinking('hm'), ask, askRes, plan, planRes], createDefaultConfig());
    expect(kinds(items)).toEqual(['work', 'question', 'plan']);
    const q = items[1];
    const pl = items[2];
    if (q.kind !== 'question' || pl.kind !== 'plan') throw new Error('shape');
    expect(q.resultNode).toBe(askRes);
    expect(pl.markdown).toBe('# P');
    expect(pl.resultNode).toBe(planRes);
  });

  it('marks a tool with no result yet as pending and an errored one as error', () => {
    const items = buildModernItems(
      [toolUse('a', 'Bash'), toolUse('b', 'Bash'), toolResult('b', 'boom', true)],
      createDefaultConfig(),
    );
    const work = items[0];
    if (work.kind !== 'work') throw new Error('shape');
    expect(work.entries.map((e) => (e.type === 'tool' ? e.status : e.type))).toEqual(['pending', 'error']);
  });

  it('leaves out records hidden in Compact, inside a run and between items', () => {
    const cfg = createDefaultConfig();
    const hook = system('stop_hook_summary');
    const items = buildModernItems([toolUse('a', 'Bash'), toolResult('a'), hook, toolUse('b', 'Bash'), text('ok'), system('stop_hook_summary')], cfg);
    expect(kinds(items)).toEqual(['work', 'text']);
    const work = items[0];
    if (work.kind !== 'work') throw new Error('shape');
    expect(work.entries.map((e) => e.type)).toEqual(['tool', 'tool']);
  });

  it('keeps a shown non-conversation record as its own row', () => {
    const cfg = createDefaultConfig();
    cfg.kinds['system.stop_hook_summary'] = { standard: true };
    const hook = system('stop_hook_summary');
    const items = buildModernItems([prompt('go'), hook, text('ok')], cfg);
    expect(kinds(items)).toEqual(['prompt', 'line', 'text']);
  });

  it('draws a slash-command prompt as its command line, not the envelope', () => {
    const items = buildModernItems([prompt('<command-name>/usage</command-name>')], createDefaultConfig());
    expect(items.map((i) => (i.kind === 'prompt' ? i.text : i.kind))).toEqual(['/usage']);
  });

  it('keeps item keys stable when records are appended', () => {
    const nodes = [prompt('go'), thinking('a'), toolUse('a', 'Bash')];
    const before = buildModernItems(nodes, createDefaultConfig()).map((i) => i.key);
    const after = buildModernItems([...nodes, toolResult('a'), text('done')], createDefaultConfig()).map((i) => i.key);
    expect(after.slice(0, before.length)).toEqual(before);
  });

  it('skips empty (redacted) thinking', () => {
    const items = buildModernItems([thinking(''), text('hi')], createDefaultConfig());
    expect(kinds(items)).toEqual(['text']);
  });
});

describe('keepUnchangedItems', () => {
  it('reuses the previous object for an item whose records did not change, so its row memo holds', () => {
    const p = prompt('go');
    const bash = toolUse('a', 'Bash');
    const first = buildModernItems([p, bash], createDefaultConfig());
    const res = toolResult('a');
    const done = text('done');
    const second = keepUnchangedItems(first, buildModernItems([p, bash, res, done], createDefaultConfig()));
    expect(second[0]).toBe(first[0]);
    expect(second[1]).not.toBe(first[1]);
    const third = keepUnchangedItems(second, buildModernItems([p, bash, res, done], createDefaultConfig()));
    expect(third.every((item, i) => item === second[i])).toBe(true);
  });

  it("replaces a record line when its kind's icon or color changes in settings", () => {
    const records = [prompt('go'), system('dev_intent')];
    const before = createDefaultConfig();
    const first = buildModernItems(records, before, records, false);
    const after = createDefaultConfig();
    after.kinds['system.dev_intent'] = { icon: 'Star', accentColor: '#ff0000' };
    const second = keepUnchangedItems(first, buildModernItems(records, after, records, false));
    expect(second[1]).not.toBe(first[1]);
    const line = (second[1] as Extract<ModernItem, { kind: 'line' }>).line;
    expect(line.icon).toBe('Star');
    expect(line.accent).toEqual({ kind: 'css', color: '#ff0000' });
    const third = keepUnchangedItems(second, buildModernItems(records, after, records, false));
    expect(third[1]).toBe(second[1]);
  });

  it('replaces a Skill step when its body arrives after the result', () => {
    const use = toolUse('s1', 'Skill', { skill: 'x' });
    const res = toolResult('s1', 'Launching skill: x');
    const body = {
      kind: 'user', userKind: 'meta-skill', sessionId: '', receivedAt: '',
      raw: { type: 'user', isMeta: true, sourceToolUseID: 's1', message: { role: 'user', content: [{ type: 'text', text: '# X' }] } },
    } as unknown as JsonlNode;
    const first = buildModernItems([prompt('go'), use, res], createDefaultConfig());
    const second = keepUnchangedItems(first, buildModernItems([prompt('go'), use, res, body], createDefaultConfig()));
    expect(second[1]).not.toBe(first[1]);
  });
});

describe('buildModernItems — results outside the displayable rows', () => {
  it('pairs a tool with a result the display filter dropped', () => {
    const bash = toolUse('a', 'Bash');
    const res = toolResult('a', 'hello');
    const items = buildModernItems([bash], createDefaultConfig(), [bash, res]);
    const work = items[0];
    if (work.kind !== 'work' || work.entries[0].type !== 'tool') throw new Error('shape');
    expect(work.entries[0].status).toBe('done');
    expect(work.entries[0].resultText).toBe('hello');
  });
});

describe('buildModernItems — how long each thought took', () => {
  const at = (node: JsonlNode, iso: string) => ({ ...node, receivedAt: iso }) as JsonlNode;

  it('times a thinking block from the record before it', () => {
    const p = at(prompt('go'), '2026-10-28T10:00:00.000Z');
    const th = at(thinking('hmm'), '2026-10-28T10:00:05.000Z');
    const items = buildModernItems([p, th], createDefaultConfig());
    const work = items[1];
    if (work.kind !== 'work' || work.entries[0].type !== 'thinking') throw new Error('shape');
    expect(work.entries[0].ms).toBe(5000);
  });

  it('has no time when either side has no timestamp', () => {
    const items = buildModernItems([prompt('go'), thinking('hmm')], createDefaultConfig());
    const work = items[1];
    if (work.kind !== 'work' || work.entries[0].type !== 'thinking') throw new Error('shape');
    expect(work.entries[0].ms).toBeNull();
  });
});

describe('buildModernItems — thinking tokens and duration', () => {
  const tokens = (n: number) => ({
    kind: 'system', subtype: 'thinking_tokens', sessionId: '', receivedAt: '',
    raw: { type: 'system', subtype: 'thinking_tokens', estimated_tokens: n },
  }) as unknown as JsonlNode;

  it('puts the last token estimate before a thought on that thought, and draws no row for it', () => {
    const th = thinking('hm');
    const items = buildModernItems([tokens(200), tokens(608), th, text('done')], createDefaultConfig());
    expect(kinds(items)).toEqual(['work', 'text']);
    const work = items[0];
    if (work.kind !== 'work' || work.entries[0].type !== 'thinking') throw new Error('shape');
    expect(work.entries[0].tokens).toBe(608);
  });

  it('prefers the CLI\'s own thinking_duration_ms over the gap between records', () => {
    const th = { ...thinking('hm'), raw: { ...(thinking('hm') as unknown as { raw: object }).raw, thinking_duration_ms: 2675 } } as unknown as JsonlNode;
    const work = buildModernItems([th], createDefaultConfig())[0];
    if (work.kind !== 'work' || work.entries[0].type !== 'thinking') throw new Error('shape');
    expect(work.entries[0].ms).toBe(2675);
  });
});

describe('buildModernItems — notices', () => {
  const notification = (type: string, title: string, body: string) => ({
    kind: 'system', subtype: 'notification', sessionId: '', receivedAt: '',
    raw: { type: 'system', subtype: 'notification', notification_type: type, title, body },
  }) as unknown as JsonlNode;
  const interrupt = {
    kind: 'user', userKind: 'interrupt', sessionId: '', receivedAt: '',
    raw: { type: 'user', message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] } },
  } as unknown as JsonlNode;

  it('draws a stop as one notice, live (notification + marker) or reloaded (marker only)', () => {
    const live = buildModernItems([notification('stop', 'Stop Request', 'Response interrupted — session still active'), system('stop_hook_summary'), interrupt], createDefaultConfig());
    expect(live.map((i) => i.kind === 'notice' ? `${i.tone}:${i.text}` : i.kind)).toEqual(['stop:Response interrupted']);
    const reloaded = buildModernItems([interrupt], createDefaultConfig());
    expect(reloaded.map((i) => i.kind === 'notice' ? `${i.tone}:${i.text}` : i.kind)).toEqual(['stop:Response interrupted']);
  });

  it('draws other notifications as notices with their title and body', () => {
    const items = buildModernItems([notification('error', 'Session Error', 'Error: boom')], createDefaultConfig());
    expect(items.map((i) => i.kind === 'notice' ? `${i.tone}:${i.text}` : i.kind)).toEqual(['error:Session Error — Error: boom']);
  });
});

describe('buildModernItems — a question waiting on you', () => {
  it('draws no question until its answer lands: the live card is the only copy, as in Compact', () => {
    const ask = toolUse('q1', 'AskUserQuestion', { questions: [] });
    expect(kinds(buildModernItems([prompt('go'), ask], createDefaultConfig()))).toEqual(['prompt']);
    expect(kinds(buildModernItems([prompt('go'), ask, toolResult('q1', 'answered')], createDefaultConfig()))).toEqual(['prompt', 'question']);
  });

  it('treats a plan waiting for approval the same way', () => {
    const plan = toolUse('p1', 'ExitPlanMode', { plan: '# P' });
    expect(kinds(buildModernItems([prompt('go'), plan], createDefaultConfig()))).toEqual(['prompt']);
  });
});

describe('buildModernItems — prompts that are not plain text', () => {
  const userNode = (userKind: string, content: unknown, extra: Record<string, unknown> = {}) => ({
    kind: 'user', userKind, sessionId: '', receivedAt: '',
    raw: { type: 'user', message: { role: 'user', content }, ...extra },
  } as unknown as JsonlNode);

  it('draws a prompt with pasted images as a bubble carrying them', () => {
    const items = buildModernItems([userNode('prompt', [
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
      { type: 'text', text: 'look at this' },
    ])], createDefaultConfig());
    expect(kinds(items)).toEqual(['prompt']);
    const p = items[0];
    if (p.kind !== 'prompt') throw new Error('shape');
    expect(p.text).toBe('look at this');
    expect(p.images).toEqual([{ src: 'data:image/png;base64,AAAA', mediaType: 'image/png' }]);
  });

  it('reads a built-in slash command echo as a command', () => {
    const echo = userNode('local-command', [{ type: 'text', text: '<command-name>/compact</command-name>\n<command-message>compact</command-message>\n<command-args>keep the plan</command-args>' }]);
    const items = buildModernItems([echo], createDefaultConfig());
    expect(kinds(items)).toEqual(['prompt']);
    const p = items[0];
    if (p.kind !== 'prompt') throw new Error('shape');
    expect(p.text).toBe('/compact keep the plan');
    expect(p.command).toEqual({ name: '/compact', args: 'keep the plan' });
  });

  it('recognizes the CLI review OmniFex sends, and not a prompt that quotes it', () => {
    const review = renderCliReviewPrompt('2.1.350', '2.1.358');
    const items = buildModernItems([prompt(review), prompt(`Why did this fail?\n${review}`)], createDefaultConfig());
    expect(items.map((i) => (i.kind === 'prompt' ? i.cliReview : 'other'))).toEqual([{ from: '2.1.350', to: '2.1.358' }, undefined]);
  });

  it('reads a just-sent slash command as a command before the CLI records it', () => {
    const p = buildModernItems([prompt('/compact keep the plan')], createDefaultConfig())[0];
    if (p?.kind !== 'prompt') throw new Error('shape');
    expect(p.command).toEqual({ name: '/compact', args: 'keep the plan' });
  });

  it('leaves prose, paths, recorded prompts and prompts with images as ordinary prompts', () => {
    const recorded = userNode('prompt', [{ type: 'text', text: '/compact is slow' }]);
    (recorded as unknown as { raw: { uuid: string } }).raw.uuid = 'u1';
    const withImage = userNode('prompt', [
      { type: 'text', text: '/review this' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
    ]);
    const items = buildModernItems([prompt('hello'), prompt('/Users/greg/x is broken'), prompt('see /compact'), recorded, withImage], createDefaultConfig());
    expect(items.map((i) => (i.kind === 'prompt' ? i.command : 'other'))).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it('reads a skill command echo as a command too', () => {
    const echo = userNode('prompt', [{ type: 'text', text: '<command-message>review</command-message>\n<command-name>/review</command-name>' }]);
    const p = buildModernItems([echo], createDefaultConfig())[0];
    if (p?.kind !== 'prompt') throw new Error('shape');
    expect(p.text).toBe('/review');
    expect(p.command).toEqual({ name: '/review' });
  });
});

describe('buildModernItems — compaction', () => {
  const boundary = {
    kind: 'system', subtype: 'compact_boundary', sessionId: '', receivedAt: '',
    raw: { type: 'system', subtype: 'compact_boundary', content: 'Conversation compacted', compactMetadata: { trigger: 'manual', preTokens: 777000, postTokens: 27000, durationMs: 70340 } },
  } as unknown as JsonlNode;
  const summary = {
    kind: 'user', userKind: 'compact-summary', sessionId: '', receivedAt: '',
    raw: { type: 'user', isCompactSummary: true, message: { role: 'user', content: [{ type: 'text', text: 'This session is being continued…' }] } },
  } as unknown as JsonlNode;

  it('folds the boundary and its summary into one compaction line', () => {
    const items = buildModernItems([text('done'), boundary, summary], createDefaultConfig());
    expect(kinds(items)).toEqual(['text', 'compaction']);
    const c = items[1];
    if (c.kind !== 'compaction') throw new Error('shape');
    expect(c.detail).toBe('manual · 777k → 27k tokens · 1m 10s');
    expect(c.summary).toBe('This session is being continued…');
    expect(c.summaryNode).toBe(summary);
  });

  it('draws a summary with no boundary before it as its own compaction line', () => {
    const items = buildModernItems([summary], createDefaultConfig());
    expect(kinds(items)).toEqual(['compaction']);
  });
});

describe('buildModernItems — injected user records', () => {
  const injected = (originKind: string, text: string) => ({
    kind: 'user', userKind: 'prompt', sessionId: '', receivedAt: '',
    raw: { type: 'user', origin: { kind: originKind }, message: { role: 'user', content: [{ type: 'text', text }] } },
  } as unknown as JsonlNode);

  it('does not draw a task notification as your prompt', () => {
    const note = injected('task-notification', '<task-notification>\n<summary>Background command "Build" completed (exit code 0)</summary>\n</task-notification>');
    const items = buildModernItems([prompt('go'), note], createDefaultConfig());
    expect(items.map((i) => (i.kind === 'prompt' ? i.text : i.kind))).toEqual(['go']);
  });

  it('does not draw a coordinator message as your prompt', () => {
    const items = buildModernItems([injected('coordinator', 'carry on')], createDefaultConfig());
    expect(items.filter((i) => i.kind === 'prompt')).toEqual([]);
  });

  it('still draws a prompt you typed', () => {
    const items = buildModernItems([injected('human', 'mine')], createDefaultConfig());
    expect(items.map((i) => (i.kind === 'prompt' ? i.text : i.kind))).toEqual(['mine']);
  });

  it('folds a skill body into its Skill step instead of drawing the classic card', () => {
    const use = toolUse('s1', 'Skill', { skill: 'omnifex-release' });
    const res = toolResult('s1', 'Launching skill: omnifex-release');
    const body = {
      kind: 'user', userKind: 'meta-skill', sessionId: '', receivedAt: '',
      raw: { type: 'user', isMeta: true, sourceToolUseID: 's1', message: { role: 'user', content: [{ type: 'text', text: 'Base directory for this skill: /x\n\n# OmniFex Release' }] } },
    } as unknown as JsonlNode;
    const items = buildModernItems([prompt('ship'), use, res, body, text('Done.')], createDefaultConfig());

    expect(kinds(items)).toEqual(['prompt', 'work', 'text']);
    const work = items[1];
    if (work.kind !== 'work') throw new Error('not work');
    const [entry] = work.entries;
    if (entry.type !== 'tool') throw new Error('not tool');
    expect(entry.skillBody).toContain('# OmniFex Release');
    expect(work.nodes).toContain(body);
  });
});

describe('buildModernItems — lost writes and recaps', () => {
  it('draws session_writes_lost as an error notice', () => {
    const lost = {
      kind: 'system', subtype: 'session_writes_lost', sessionId: '', receivedAt: '',
      raw: { type: 'system', subtype: 'session_writes_lost', error_code: 'EDQUOT', lost: ['global_config'] },
    } as unknown as JsonlNode;
    const items = buildModernItems([lost], createDefaultConfig());
    expect(items.map((i) => i.kind === 'notice' ? i.tone : i.kind)).toEqual(['error']);
    expect(items[0].kind === 'notice' && items[0].text).toMatch(/disk quota is used up/);
  });

  it('draws the away summary and /recap output as a recap, not as Compact draws them', () => {
    const away = {
      kind: 'system', subtype: 'away_summary', sessionId: '', receivedAt: '',
      raw: { type: 'system', subtype: 'away_summary', content: 'We fixed the card.' },
    } as unknown as JsonlNode;
    const recap = {
      kind: 'system', subtype: 'local_command', sessionId: '', receivedAt: '',
      raw: { type: 'system', subtype: 'local_command', content: '<local-command-stdout>Tests pass.</local-command-stdout>', commandRun: { command: 'recap' } },
    } as unknown as JsonlNode;
    const other = {
      kind: 'system', subtype: 'local_command', sessionId: '', receivedAt: '',
      raw: { type: 'system', subtype: 'local_command', content: '<local-command-stdout>Total cost: $1</local-command-stdout>', commandRun: { command: 'cost' } },
    } as unknown as JsonlNode;
    const items = buildModernItems([away, recap, other], createDefaultConfig());
    expect(items.map((i) => i.kind === 'recap' ? `recap:${i.text}` : i.kind)).toEqual([
      'recap:We fixed the card.',
      'recap:Tests pass.',
      'line',
    ]);
  });
});

describe('buildModernItems — instructions and permission mode', () => {
  it('draws an instructions attachment as one instructions item listing its files', () => {
    const att = {
      kind: 'attachment', sessionId: '', receivedAt: '2026-11-02T00:00:00.000Z',
      raw: { type: 'attachment', attachment: { type: 'instructions', files: [
        { path: '/Users/g/.claude-personal/CLAUDE.md', type: 'User', content: 'x' },
        { path: '/Users/g/Repos/omnifex/CLAUDE.md', type: 'Project', content: 'y' },
        { content: 'no path' },
      ] } },
    } as unknown as JsonlNode;
    const items = buildModernItems([att], createDefaultConfig());
    expect(items).toHaveLength(1);
    const it0 = items[0];
    expect(it0.kind).toBe('instructions');
    expect(it0.kind === 'instructions' && it0.files).toEqual([
      { path: '/Users/g/.claude-personal/CLAUDE.md', scope: 'User' },
      { path: '/Users/g/Repos/omnifex/CLAUDE.md', scope: 'Project' },
    ]);
  });

  it('draws a permission-mode change as a line naming the mode', () => {
    const pm = (mode: string) => ({ kind: 'permission-mode', sessionId: '', raw: { type: 'permission-mode', permissionMode: mode } }) as unknown as JsonlNode;
    const items = buildModernItems([pm('acceptEdits'), pm('auto'), pm('somethingNew')], createDefaultConfig());
    expect(items.map((i) => i.kind === 'line' ? `${i.line.title}: ${i.line.detail}` : i.kind)).toEqual([
      'Permission mode: Accept Edits',
      'Permission mode: Auto',
      'Permission mode: somethingNew',
    ]);
  });
});

describe('buildModernItems — live control changes', () => {
  const change = (control: string, value: string) => ({
    kind: 'control-change', control, value, sessionId: 't', receivedAt: '2026-11-02T00:00:00.000Z',
  }) as unknown as JsonlNode;

  it('draws each as a line, worded as the persisted line is', () => {
    const items = buildModernItems([
      change('permission', 'acceptEdits'),
      change('permission', 'auto'),
      change('effort', 'xhigh'),
      change('model', 'claude-opus-5-5'),
    ], createDefaultConfig());
    expect(items.map((i) => i.kind === 'line' ? `${i.line.title}: ${i.line.detail}` : i.kind)).toEqual([
      'Permission mode: Accept Edits',
      'Permission mode: Auto',
      'Effort: Extra High',
      'Model: claude-opus-5-5',
    ]);
  });
});

describe('buildModernItems — nothing borrows the Compact card but content', () => {
  it('draws every shown non-conversation record as a line', () => {
    const records = [
      { kind: 'system', subtype: 'api_error', sessionId: '', receivedAt: 'x', raw: { type: 'system', subtype: 'api_error', content: 'Overloaded' } },
      { kind: 'system', subtype: 'local_command', sessionId: '', receivedAt: 'x', raw: { type: 'system', subtype: 'local_command', content: '<local-command-stdout>Total cost: $1</local-command-stdout>', commandRun: { command: 'cost' } } },
    ] as unknown as JsonlNode[];
    const cfg = createDefaultConfig();
    for (const k of ['system.unknown', 'system.local_command']) cfg.kinds[k] = { standard: true };
    expect(buildModernItems(records, cfg).map((i) => i.kind)).toEqual(['line', 'line']);
  });
});

describe('buildModernItems — Standard and Expanded', () => {
  // nested_memory is hidden in Standard by default.
  const nested = {
    kind: 'attachment', sessionId: '', receivedAt: '2026-11-03T00:00:00.000Z',
    raw: { type: 'attachment', attachment: { type: 'nested_memory', path: '/r/src/CLAUDE.md', content: { path: '/r/src/CLAUDE.md' } } },
  } as unknown as JsonlNode;

  it('leaves a kind hidden in Standard out when filtered (the default)', () => {
    expect(buildModernItems([nested], createDefaultConfig())).toEqual([]);
    expect(buildModernItems([nested], createDefaultConfig(), [nested], true)).toEqual([]);
  });

  it('draws it as a Modern line unfiltered (Expanded)', () => {
    const items = buildModernItems([nested], createDefaultConfig(), [nested], false);
    expect(items.map((i) => i.kind === 'line' ? i.line.title : i.kind)).toEqual(['Nested memory — src/CLAUDE.md']);
  });
});

describe('buildModernItems — no classic fallback', () => {
  it('leaves no record to the classic card', () => {
    const items = buildModernItems(ALL_KIND_RECORDS, createDefaultConfig(), ALL_KIND_RECORDS, false);
    const left = items.filter((i) => (i as { kind: string }).kind === 'other')
      .map((i) => KIND_OF_RECORD.get((i as { node: JsonlNode }).node));
    expect(left).toEqual([]);
  });
});
