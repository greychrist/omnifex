import { describe, it, expect } from 'vitest';
import {
  plainSummary,
  turnEndBody,
  sessionSubtitle,
  noteTurnPrompt,
  noteCompaction,
} from '../services/sessions/turn-end-notification';

describe('plainSummary', () => {
  it('keeps the first sentence and drops headings, Markdown and lists', () => {
    const text = '## Fixed\n\nFixed: each card now keeps **its own** height when another one in the row is opened.\n\n- **Cause:** the cards sit in a CSS grid.';
    expect(plainSummary(text)).toBe('Fixed: each card now keeps its own height when another one in the row is opened.');
  });

  it('adds a second sentence while it fits', () => {
    expect(plainSummary('Done. Seed packets now sort by planting month.')).toBe('Done. Seed packets now sort by planting month.');
  });

  it('strips inline code, links and emphasis', () => {
    expect(plainSummary('Added `items-start` to the [grid](https://x.y/z) in _LimaViewer_.'))
      .toBe('Added items-start to the grid in LimaViewer.');
  });

  it('skips code fences and tables', () => {
    expect(plainSummary('```ts\nconst x = 1;\n```\n| a | b |\n|---|---|\nShipped it.')).toBe('Shipped it.');
  });

  it('cuts a long sentence at a word boundary with an ellipsis', () => {
    const long = 'word '.repeat(60).trim() + '.';
    const out = plainSummary(long, 40);
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/wor…$/);
  });

  it('is empty when nothing readable is left', () => {
    expect(plainSummary('```\ncode only\n```')).toBe('');
  });
});

describe('sessionSubtitle', () => {
  it('uses the session title, a rename winning over the CLI’s own', () => {
    expect(sessionSubtitle({ aiTitle: 'Fix card layout' })).toBe('Fix card layout');
    expect(sessionSubtitle({ aiTitle: 'Fix card layout', customTitle: 'Cards' })).toBe('Cards');
  });

  it('falls back to the CLI title when a rename was cleared', () => {
    expect(sessionSubtitle({ aiTitle: 'Fix card layout', customTitle: '  ' })).toBe('Fix card layout');
  });

  it('says Untitled Session before the session has a name', () => {
    expect(sessionSubtitle(undefined)).toBe('Untitled Session');
    expect(sessionSubtitle({})).toBe('Untitled Session');
  });
});

describe('turnEndBody', () => {
  const ok = { isError: false, body: 'Task complete', answer: null as string | null, notes: {} };

  it('says what a manual compaction did, with the size it started from', () => {
    expect(turnEndBody({ ...ok, notes: { command: 'compact', compact: { trigger: 'manual', preTokens: 182_345 } } }))
      .toBe('Compacted · 182k tokens → summary');
  });

  it('still names a /compact whose boundary has not arrived yet', () => {
    expect(turnEndBody({ ...ok, notes: { command: 'compact' } })).toBe('Compacted the conversation');
  });

  it('tags an answer when Claude compacted on its own during the turn', () => {
    expect(turnEndBody({ ...ok, answer: 'Fixed the grid.', notes: { compact: { trigger: 'auto', preTokens: 160_000 } } }))
      .toBe('Fixed the grid. · auto-compacted');
  });

  it('uses the answer’s first sentence', () => {
    expect(turnEndBody({ ...ok, answer: '## Done\n\nThe tests pass. Next I will tidy up.' }))
      .toBe('The tests pass. Next I will tidy up.');
  });

  it('names a slash command that left no answer', () => {
    expect(turnEndBody({ ...ok, notes: { command: 'context' } })).toBe('Ran /context');
  });

  it('prefers the answer when a slash command produced one', () => {
    expect(turnEndBody({ ...ok, answer: 'No issues found.', notes: { command: 'review' } })).toBe('No issues found.');
  });

  it('says the turn finished when there is nothing else to say', () => {
    expect(turnEndBody(ok)).toBe('Turn finished');
  });

  it('marks a failure in the body, with its reason', () => {
    expect(turnEndBody({ ...ok, isError: true, body: 'Hit max turns for this task' })).toBe('Failed: Hit max turns for this task');
    expect(turnEndBody({ ...ok, isError: true, body: 'Task failed' })).toBe('Turn failed');
  });
});

describe('turn notes', () => {
  it('records the slash command that opens a turn, and resets for each new turn', () => {
    const handle: Parameters<typeof noteTurnPrompt>[0] = { turn: { status: 'idle', since: null } };
    noteTurnPrompt(handle, '/compact keep the plan');
    expect(handle.turnNotes).toEqual({ command: 'compact' });
    handle.turn = { status: 'idle', since: null };
    noteTurnPrompt(handle, 'what next?');
    expect(handle.turnNotes).toEqual({});
  });

  it('keeps the turn’s notes when a prompt is queued mid-turn', () => {
    const handle: Parameters<typeof noteTurnPrompt>[0] = { turn: { status: 'running', since: 'x' }, turnNotes: { command: 'review' } };
    noteTurnPrompt(handle, '/context');
    expect(handle.turnNotes).toEqual({ command: 'review' });
  });

  it('does not take a path for a command', () => {
    const handle: Parameters<typeof noteTurnPrompt>[0] = { turn: { status: 'idle', since: null } };
    noteTurnPrompt(handle, '/Users/me/notes.md is wrong');
    expect(handle.turnNotes).toEqual({});
  });

  it('records a compaction during a turn, and ignores one that lands after it ended', () => {
    const running: Parameters<typeof noteCompaction>[0] = { turn: { status: 'running', since: 'x' } };
    noteCompaction(running, { trigger: 'auto', preTokens: 5 });
    expect(running.turnNotes).toEqual({ compact: { trigger: 'auto', preTokens: 5 } });

    const idle: Parameters<typeof noteCompaction>[0] = { turn: { status: 'idle', since: null } };
    noteCompaction(idle, { trigger: 'manual', preTokens: 5 });
    expect(idle.turnNotes).toBeUndefined();
  });
});
