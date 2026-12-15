import type { TurnState } from './types';

export interface SessionTitles {
  aiTitle?: string;
  customTitle?: string;
}

export interface TurnCompaction {
  trigger: 'manual' | 'auto' | null;
  preTokens: number | null;
}

export interface TurnNotes {
  command?: string;
  compact?: TurnCompaction;
}

interface TurnTracked {
  turn: TurnState;
  turnNotes?: TurnNotes;
}

const SUMMARY_MAX = 180;
const COMMAND = /^\/([a-z][\w:-]*)(\s|$)/i;

function stripInline(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=[\s).,;:!?]|$)/g, '$1$2');
}

function firstParagraph(text: string): string {
  let inFence = false;
  const lines: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    const skip = inFence || line.startsWith('#') || line.startsWith('|') || /^[-*_]{3,}$/.test(line);
    if (!line || skip) {
      if (lines.length && !inFence && !line) break;
      continue;
    }
    lines.push(stripInline(line.replace(/^>\s*/, '').replace(/^([-*+]|\d+[.)])\s+/, '')));
  }
  return lines.join(' ');
}

function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '')}…`;
}

export function plainSummary(text: string, max = SUMMARY_MAX): string {
  const flat = firstParagraph(text).replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const sentences = flat.split(/(?<=[.!?])\s+/);
  let summary = sentences[0];
  for (const next of sentences.slice(1)) {
    if (summary.length + 1 + next.length > max) break;
    summary = `${summary} ${next}`;
  }
  return clipAtWord(summary, max);
}

export function sessionSubtitle(titles: SessionTitles | undefined): string {
  return titles?.customTitle?.trim() || titles?.aiTitle?.trim() || 'Untitled Session';
}

function formatTokens(n: number): string {
  return n < 1000 ? String(n) : `${Math.round(n / 1000)}k`;
}

export interface TurnEndInput {
  isError: boolean;
  body: string;
  answer: string | null;
  notes: TurnNotes;
}

export function turnEndBody({ isError, body, answer, notes }: TurnEndInput): string {
  if (isError) return body === 'Task failed' ? 'Turn failed' : `Failed: ${plainSummary(body) || body}`;
  const compact = notes.compact;
  if (compact?.trigger === 'manual' || notes.command === 'compact') {
    return compact?.preTokens ? `Compacted · ${formatTokens(compact.preTokens)} tokens → summary` : 'Compacted the conversation';
  }
  const summary = answer ? plainSummary(answer) : '';
  if (summary && compact) return `${plainSummary(answer ?? '', SUMMARY_MAX - 17)} · auto-compacted`;
  if (summary) return summary;
  if (notes.command) return `Ran /${notes.command}`;
  return 'Turn finished';
}

export function noteTurnPrompt(handle: TurnTracked, prompt: string): void {
  if (handle.turn.status === 'running') return;
  const command = COMMAND.exec(prompt.trim())?.[1];
  handle.turnNotes = command ? { command: command.toLowerCase() } : {};
}

export function noteCompaction(handle: TurnTracked, compact: TurnCompaction): void {
  if (handle.turn.status !== 'running') return;
  handle.turnNotes = { ...handle.turnNotes, compact };
}
