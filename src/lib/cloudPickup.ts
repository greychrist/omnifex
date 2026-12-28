/** Where a transcript stops being the cloud's and becomes this Mac's: the CLI's own teleport records. */
import type { JsonlNode } from '@/types/jsonl';
import { commandEnvelopeKind, parseCommandEnvelope } from './commandEnvelope';

const MARKER = 'This session is being continued from another machine.';

function textOf(node: JsonlNode): string {
  const raw = (node as { raw?: { content?: unknown; message?: { content?: unknown } } }).raw;
  const content = raw?.message?.content ?? raw?.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => (b as { text?: string }).text ?? '').join('');
}

export function isCloudPickupRecord(node: JsonlNode): boolean {
  return node.kind === 'user' && node.userKind === 'meta-other' && textOf(node).startsWith(MARKER);
}

/** The records OmniFex's own pickup leaves right after the marker, which nobody typed. */
export function isCloudPickupTail(node: JsonlNode): boolean {
  if (node.kind === 'custom-title') return true;
  if (node.kind === 'system' && node.subtype === 'informational') return textOf(node).startsWith('Session resumed');
  if (node.kind === 'system' && node.subtype === 'local_command') return textOf(node).includes('Session renamed to:');
  if (node.kind !== 'user' || node.userKind !== 'local-command') return false;
  const text = textOf(node);
  return commandEnvelopeKind(text) === 'echo' && parseCommandEnvelope(text)?.name === '/rename';
}

export interface MissingBranch {
  name: string;
  stayedOn: string | null;
}

/** The CLI's own report that the cloud branch was not checked out, from the records right after the marker. */
export function missingBranchAfter(marker: JsonlNode, messages: readonly JsonlNode[]): MissingBranch | null {
  const at = messages.indexOf(marker);
  for (const node of messages.slice(at + 1, at + 4)) {
    if (node.kind !== 'system' || node.subtype !== 'informational') continue;
    const name = /^Session resumed without branch: .*'([^']+)'/.exec(textOf(node))?.[1];
    if (!name) continue;
    const gitBranch = (marker as { raw?: { gitBranch?: unknown } }).raw?.gitBranch;
    return { name, stayedOn: typeof gitBranch === 'string' && gitBranch && gitBranch !== 'HEAD' ? gitBranch : null };
  }
  return null;
}

export function cloudSessionUrl(messages: readonly JsonlNode[]): string | null {
  for (const node of messages) {
    if (node.kind !== 'attachment') continue;
    const att = (node.raw as { attachment?: { type?: unknown; url?: unknown } }).attachment;
    if (att?.type === 'remote_session_change' && typeof att.url === 'string' && att.url.startsWith('https://claude.ai/')) return att.url;
  }
  return null;
}
