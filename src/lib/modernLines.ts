import type { JsonlNode } from '@/types/jsonl';
import { KIND_REGISTRY, resolveKind, type IconName, type MessageRenderingConfig } from './messageRenderingConfig';
import { classifyStandaloneKind } from './messageKind';
import { bookkeepingText, progressText, rateLimitText, streamEnvelopeText, systemRecordText } from './recordText';
import { summariseContextAttachment } from './contextLedger';
import { isTaskLifecycleMarker } from './subagentEvents';
import { commandEnvelopeKind, localCommandOutput, type SlashCommand } from './commandEnvelope';
import { commandStyleFor, type CommandStyle } from './commandStyles';
import type { CliReviewRange } from './cliReviewPrompt';
import { EFFORT_OPTIONS, PERMISSION_OPTIONS } from './sessionDefaultOptions';
import { EFFORT_LEVELS, PERMISSION_MODES } from '@/components/ControlBar';

export type LineAccent = { kind: 'css'; color: string } | { kind: 'model'; model: string };

export interface ModernLine {
  icon: IconName;
  title: string;
  detail?: string;
  body?: string;
  /** Stands in for a folded body, so it goes once the body is open. */
  preview?: string;
  mono?: boolean;
  fold?: boolean;
  tone?: 'error' | 'warn';
  accent?: LineAccent;
  /** The accent is the detail's own color (a model, effort or mode), not the record kind's. */
  tintDetail?: boolean;
}

const DETAIL_MAX = 100;
const OPEN_LINES_MAX = 15;

export function permissionModeLabel(mode: string): string {
  if (mode === 'auto') return 'Auto';
  return PERMISSION_OPTIONS.claude.find((o) => o.id === mode)?.label ?? mode;
}

function cssAccent(textClass: string | undefined): LineAccent | undefined {
  const name = textClass?.match(/^text-(.+)$/)?.[1];
  return name ? { kind: 'css', color: `var(--color-${name})` } : undefined;
}

function permissionAccent(mode: string): LineAccent | undefined {
  return cssAccent(PERMISSION_MODES.find((m) => m.id === mode)?.color);
}

function effortAccent(value: string): LineAccent | undefined {
  return cssAccent(EFFORT_LEVELS.find((l) => l.id === value)?.color);
}

function withAccent(line: ModernLine, accent: LineAccent | undefined): ModernLine {
  return accent ? { ...line, accent, tintDetail: true } : line;
}

function effortLabel(value: string): string {
  if (value === 'auto') return 'Auto';
  return EFFORT_OPTIONS.claude.find((o) => o.id === value)?.label ?? value;
}

function humanize(id: string): string {
  const s = id.replace(/[_-]+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : id;
}

function withText(base: Omit<ModernLine, 'detail' | 'body' | 'fold'>, text: string): ModernLine {
  const t = text.trim();
  if (!t) return base;
  if (!t.includes('\n') && t.length <= DETAIL_MAX) return { ...base, detail: t };
  return { ...base, body: t, fold: true };
}

export const COMMAND_ICONS: Readonly<Record<string, IconName>> = {
  compact: 'Scissors',
  autocompact: 'Scissors',
  recap: 'History',
  model: 'Cpu',
  effort: 'Zap',
  permissions: 'ShieldCheck',
  commit: 'GitCommitHorizontal',
  review: 'GitPullRequest',
  'code-review': 'GitPullRequest',
};

/** The same color as the picker's own marker for that switch. */
function switchAccent(name: string, args: string | undefined): LineAccent | undefined {
  const value = args?.trim();
  if (!value) return undefined;
  if (name === 'model') return { kind: 'model', model: value };
  return name === 'effort' ? effortAccent(value) : undefined;
}

const PREVIEW_MAX = 60;

export function slashCommandLine(
  command: SlashCommand,
  style: { icon: IconName; accentColor: string },
  chosen: readonly CommandStyle[] = [],
): ModernLine {
  const name = command.name.replace(/^\//, '');
  const own = commandStyleFor(name, chosen);
  const line = withAccent(withText({
    icon: own?.icon ?? COMMAND_ICONS[name] ?? style.icon,
    title: humanize(name.slice(name.lastIndexOf(':') + 1)),
    accent: { kind: 'css', color: own?.color ?? style.accentColor },
  }, command.args ?? ''), switchAccent(name, command.args));
  return line.body ? { ...line, preview: `${line.body.split('\n', 1)[0].slice(0, PREVIEW_MAX).replace(/[.\s]+$/, '')}…` } : line;
}

export function cliReviewLine(range: CliReviewRange, prompt: string, accentColor: string): ModernLine {
  return {
    icon: 'ListChecks',
    title: 'Claude Code release review',
    detail: `${range.from} → ${range.to}`,
    body: prompt.trim(),
    fold: true,
    accent: { kind: 'css', color: accentColor },
  };
}

function commandOutputLine(icon: IconName, title: string, output: string): ModernLine {
  const body = output.replace(/^\n+|\s+$/g, '');
  if (!body) return { icon, title };
  return { icon, title, body, mono: true, fold: body.split('\n').length > OPEN_LINES_MAX };
}

function peerMessageLine(raw: unknown, icon: IconName): ModernLine {
  const origin = (raw as { origin?: { name?: unknown; from?: unknown; body?: unknown } }).origin;
  const sender = [origin?.name, origin?.from].find((v): v is string => typeof v === 'string' && v !== '') ?? 'another session';
  const title = `Message from ${sender}`;
  const body = typeof origin?.body === 'string' ? origin.body.replace(/^\n+|\s+$/g, '') : '';
  if (!body) return { icon, title };
  if (!body.includes('\n') && body.length <= DETAIL_MAX) return { icon, title, detail: body };
  return { icon, title, body, fold: body.split('\n').length > OPEN_LINES_MAX };
}

const ERROR_SUBTYPES = new Set(['api_error', 'error_during_execution', 'permission_denied']);

export function modernLineOf(
  node: JsonlNode,
  messages: readonly JsonlNode[],
  config: MessageRenderingConfig,
): ModernLine {
  const kindId = classifyStandaloneKind(node, messages) ?? blockKindOf(node);
  const style = resolveKind(config, kindId);
  const label = KIND_REGISTRY[kindId]?.label ?? humanize(kindId);
  const line = specificLine(node, kindId, style.icon, label) ?? genericLine(node, style.icon, label);
  return line.accent || line.tone ? line : { ...line, accent: { kind: 'css', color: style.accentColor } };
}

function blockKindOf(node: JsonlNode): string {
  if (node.kind === 'user') {
    const content = (node.raw as { message?: { content?: unknown } }).message?.content;
    const blocks = Array.isArray(content) ? (content as { type?: unknown }[]) : [];
    if (blocks.some((b) => b?.type === 'tool_result')) return 'user.tool-result';
    if (blocks.some((b) => b?.type === 'image')) return 'user.image';
    return 'user.prompt';
  }
  if (node.kind === 'assistant') return 'assistant.text';
  return 'unknown';
}

function recordTextOf(node: JsonlNode): string {
  const content = ((node as { raw?: unknown }).raw as { message?: { content?: unknown } } | undefined)?.message?.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const b of content as Record<string, unknown>[]) {
    if (b?.type === 'text' && typeof b.text === 'string') parts.push(b.text);
    if (b?.type === 'tool_result') {
      const c = b.content;
      if (typeof c === 'string') parts.push(c);
      else if (Array.isArray(c)) {
        for (const x of c as Record<string, unknown>[]) if (x?.type === 'text' && typeof x.text === 'string') parts.push(x.text);
      }
    }
  }
  return parts.join('\n');
}

function genericLine(node: JsonlNode, icon: IconName, label: string): ModernLine {
  const text = recordTextOf(node);
  if (text.trim()) return withText({ icon, title: label }, text);
  const raw = (node as { raw?: unknown }).raw;
  return raw === undefined ? { icon, title: label } : { icon, title: label, body: JSON.stringify(raw, null, 2), mono: true, fold: true };
}

function specificLine(node: JsonlNode, kindId: string, icon: IconName, label: string): ModernLine | null {

  switch (node.kind) {
    case 'control-change':
      if (node.control === 'permission') return withAccent({ icon, title: 'Permission mode', detail: permissionModeLabel(node.value) }, permissionAccent(node.value));
      if (node.control === 'effort') return withAccent({ icon, title: 'Effort', detail: effortLabel(node.value) }, effortAccent(node.value));
      return { icon, title: 'Model', detail: node.value, accent: { kind: 'model', model: node.value }, tintDetail: true };

    case 'permission-mode': {
      const mode = node.raw.permissionMode;
      return typeof mode === 'string' && mode
        ? withAccent({ icon, title: 'Permission mode', detail: permissionModeLabel(mode) }, permissionAccent(mode))
        : { icon, title: 'Permission mode' };
    }

    case 'last-prompt':
    case 'ai-title':
    case 'custom-title':
    case 'queue-operation':
    case 'file-history-snapshot':
      return { icon, title: bookkeepingText(node) };

    case 'system': {
      const raw = node.raw as unknown as { content?: unknown; commandRun?: { command?: unknown } };
      if (node.subtype === 'local_command') {
        const command = typeof raw.commandRun?.command === 'string' ? `/${raw.commandRun.command}` : 'Command output';
        return commandOutputLine(icon, command, localCommandOutput(typeof raw.content === 'string' ? raw.content : ''));
      }
      const title = kindId === 'system.unknown'
        ? KIND_REGISTRY[`system.${node.subtype}`]?.label ?? humanize(node.subtype)
        : label;
      return withText({ icon, title, ...(ERROR_SUBTYPES.has(node.subtype) ? { tone: 'error' as const } : {}) }, systemRecordText(node.raw, node.subtype));
    }

    case 'attachment': {
      const att = (node.raw as { attachment?: Record<string, unknown> }).attachment;
      const summary = summariseContextAttachment(att);
      return summary === null ? null : { icon, title: summary };
    }

    case 'rate-limit-event':
      return withText({ icon, title: label }, rateLimitText(node.raw.rate_limit_info));

    case 'progress': {
      const { variant, fields } = progressText(node.raw.data);
      return withText({ icon, title: variant ? `Progress · ${variant}` : 'Progress' }, fields);
    }

    case 'cli-stream-init':
    case 'cli-stream-result':
      return withText({ icon, title: label }, streamEnvelopeText(node));

    case 'unknown': {
      const raw = node.raw;
      if (raw.type === 'permission_request') {
        const tool = (raw as { tool_name?: unknown }).tool_name;
        return typeof tool === 'string' && tool ? { icon, title: label, detail: tool } : { icon, title: label };
      }
      if (raw.type === 'summary') {
        const summary = (raw as { summary?: unknown }).summary;
        return withText({ icon, title: label }, typeof summary === 'string' ? summary : '');
      }
      // "Unrecognized" is reserved for types nothing knows: the CLI review looks for it.
      const json = JSON.stringify(raw, null, 2);
      if (kindId === 'cli-state') {
        return { icon, title: `${label}: ${String(raw.type)}`, body: json, mono: true, fold: true };
      }
      if (kindId === 'queue-lifecycle') {
        const state = (raw as { state?: unknown }).state;
        return { icon, title: typeof state === 'string' && state ? `${label}: ${state}` : label, body: json, mono: true, fold: true };
      }
      if (isTaskLifecycleMarker(raw)) {
        const r = raw as { subtype: string; task_type?: unknown; description?: unknown; status?: unknown };
        const detail = [r.task_type, r.description, r.status].filter((v): v is string => typeof v === 'string' && v !== '').join(' · ');
        return { icon, title: humanize(r.subtype), ...(detail ? { detail } : {}), body: json, mono: true, fold: true };
      }
      const base = typeof raw.type === 'string' ? raw.type : 'untyped record';
      const subtype = (raw as { subtype?: unknown }).subtype;
      const type = typeof subtype === 'string' && subtype ? `${base}.${subtype}` : base;
      return { icon, title: `Unrecognized record: ${type}`, body: JSON.stringify(raw, null, 2), mono: true, fold: true, tone: 'warn' };
    }

    case 'user': {
      // Pre-2.1.283 transcripts carry a built-in command's stdout as a user record.
      const content = (node.raw as { message?: { content?: unknown } }).message?.content;
      const text = typeof content === 'string'
        ? content
        : Array.isArray(content)
          ? content.map((b) => ((b as { type?: unknown }).type === 'text' ? String((b as { text?: string }).text ?? '') : '')).join('\n')
          : '';
      if (node.userKind === 'local-command' && commandEnvelopeKind(text) === 'output') {
        return commandOutputLine(icon, 'Command output', localCommandOutput(text));
      }
      if (node.userKind === 'peer-message') return peerMessageLine(node.raw, icon);
      return null;
    }

    default:
      return null;
  }
}
