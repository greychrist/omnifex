/** Maps the CLI's `get_usage` control reply. The reply is undocumented, so every field is read defensively. */

export interface UsageWindow {
  /** The rate-limit type the window is stored under. Open set: the CLI's `limits` list is generic. */
  type: string;
  label: string;
  pct_used: number;
  /** Epoch seconds; null when the CLI gave no reset time. */
  resets_at: number | null;
}

export interface UsageRow { name: string; pct_used: number }

export interface UsageData {
  subscription_type: string | null;
  windows: UsageWindow[];
  /** The CLI's last-24h recommendations. */
  contributing: { pct: number; title: string; detail: string }[];
  skills: UsageRow[];
  subagents: UsageRow[];
  plugins: UsageRow[];
  mcp_servers: UsageRow[];
}

type Json = Record<string, unknown>;

function obj(v: unknown): Json | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null;
}

function list(v: unknown): Json[] {
  return Array.isArray(v) ? v.map(obj).filter((x): x is Json => x !== null) : [];
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function epochSeconds(v: unknown): number | null {
  const iso = str(v);
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

// The CLI classifies a meter on `kind`, never on a label; so does this.
function windowFor(limit: Json): UsageWindow | null {
  const kind = str(limit.kind);
  const pct = num(limit.percent);
  if (!kind || pct == null) return null;

  const scopeKey = str(limit.scope_key);
  const scopeName = str(obj(obj(limit.scope)?.model)?.display_name) ?? scopeKey;
  const rest = { pct_used: pct, resets_at: epochSeconds(limit.resets_at) };

  if (kind === 'session') return { type: 'five_hour', label: 'Current session', ...rest };
  if (kind === 'weekly_all') return { type: 'seven_day', label: 'Current week (all models)', ...rest };
  if (kind === 'weekly_scoped' && scopeKey) {
    return { type: `seven_day_${scopeKey}`, label: `Current week (${scopeName})`, ...rest };
  }
  // A kind this build has not met is still shown and stored, under its own name.
  const text = kind.replace(/_/g, ' ');
  return {
    type: scopeKey ? `${kind}_${scopeKey}` : kind,
    label: scopeName ? `${text} (${scopeName})` : text,
    ...rest,
  };
}

function rows(v: unknown): UsageRow[] {
  const out: UsageRow[] = [];
  for (const r of list(v)) {
    const name = str(r.name);
    const pct = num(r.pct);
    if (name && pct != null) out.push({ name, pct_used: pct });
  }
  return out;
}

export function usageFromReply(reply: unknown): UsageData {
  const root = obj(reply) ?? {};
  const day = obj(obj(root.behaviors)?.day) ?? {};

  const windows: UsageWindow[] = [];
  for (const limit of list(obj(root.rate_limits)?.limits)) {
    const w = windowFor(limit);
    if (w && !windows.some((x) => x.type === w.type)) windows.push(w);
  }

  const contributing: UsageData['contributing'] = [];
  for (const r of list(day.recommendations)) {
    const title = str(r.title);
    const pct = num(r.pct);
    if (title && pct != null) contributing.push({ pct, title, detail: str(r.detail) ?? '' });
  }

  return {
    subscription_type: str(root.subscription_type),
    windows,
    contributing,
    skills: rows(day.skills),
    subagents: rows(day.agents),
    plugins: rows(day.plugins),
    mcp_servers: rows(day.mcp_servers),
  };
}
