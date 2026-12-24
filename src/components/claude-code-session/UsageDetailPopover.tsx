import * as React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { Popover } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { UsageRunResult } from '@/lib/api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  data: UsageRunResult | null;
  loading: boolean;
  onRefresh: () => void;
  nowMs?: number;
  align?: 'start' | 'center' | 'end';
  sessionCost?: import('@/lib/api').SessionCostSnapshot | null;
}

function resetsLabel(epochSeconds: number): string {
  const d = new Date(epochSeconds * 1000);
  const day = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${day} at ${time}`;
}

function ageLabel(observedAt: number, now: number): string {
  const ms = now - observedAt;
  if (ms < 60_000) return 'just now';
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  return `${hrs}h ${min % 60}m ago`;
}

function pctColor(pct: number): string {
  if (pct >= 90) return 'bg-red-400';
  if (pct >= 75) return 'bg-orange-400';
  if (pct >= 50) return 'bg-yellow-400';
  return 'bg-green-400';
}

export function UsageDetailPopover({
  open,
  onOpenChange,
  trigger,
  data,
  loading,
  onRefresh,
  nowMs,
  align = 'end',
  sessionCost,
}: Props) {
  const now = nowMs ?? Date.now();

  const content = (
    <div className="w-[420px] max-h-[70vh] overflow-y-auto">
      {sessionCost && (
        <Section title="This session (computed)">
          <KV k="Total" v={`${sessionCost.estimated ? '~' : ''}$${sessionCost.totalUsd.toFixed(4)}`} />
          <KV k="Input" v={`$${sessionCost.breakdown.inputUsd.toFixed(4)}`} />
          <KV k="Output" v={`$${sessionCost.breakdown.outputUsd.toFixed(4)}`} />
          <KV k="Cache read" v={`$${sessionCost.breakdown.cacheReadUsd.toFixed(4)}`} />
          <KV k="Cache write" v={`$${sessionCost.breakdown.cacheWriteUsd.toFixed(4)}`} />
          {sessionCost.subagentUsd > 0 && (
            <KV k="Subagents" v={`$${sessionCost.subagentUsd.toFixed(4)}`} />
          )}
          <KV
            k="Tokens"
            v={`${sessionCost.tokens.input} in / ${sessionCost.tokens.output} out / ${sessionCost.tokens.cacheRead} cr / ${sessionCost.tokens.cacheWrite} cw`}
          />
        </Section>
      )}
      {data == null && (
        <div className="text-sm text-muted-foreground">No usage data yet.</div>
      )}
      {data?.ok === false && (
        <div className="space-y-2">
          <div className="text-sm font-medium text-red-400">Couldn't read usage</div>
          <div className="text-xs text-muted-foreground">{data.error}</div>
          <RefreshButton loading={loading} onRefresh={onRefresh} />
        </div>
      )}
      {data && data.ok && (
        <div className="space-y-4">
          {data.parsed.windows.length > 0 && (
          <Section title="Limits">
            {data.parsed.windows.map((w) => (
              <div key={w.type} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{w.label}</span>
                  <span className="font-mono">{w.pct_used.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded bg-foreground/10">
                  <div
                    className={cn('h-full', pctColor(w.pct_used))}
                    style={{ width: `${Math.min(100, Math.max(0, w.pct_used))}%` }}
                  />
                </div>
                {w.resets_at != null && (
                  <div className="text-[11px] text-muted-foreground">
                    Resets {resetsLabel(w.resets_at)}
                  </div>
                )}
              </div>
            ))}
          </Section>
          )}

          {data.parsed.contributing.length > 0 && (
            <Section title="What's contributing">
              {data.parsed.contributing.map((c) => (
                <div key={c.title} className="space-y-0.5">
                  <div className="text-xs font-medium">{c.pct}% {c.title}</div>
                  {c.detail && <div className="text-[11px] text-muted-foreground">{c.detail}</div>}
                </div>
              ))}
            </Section>
          )}

          {data.parsed.skills.length > 0 && (
            <UsageRankedTable title="Skills" rows={data.parsed.skills} />
          )}
          {data.parsed.subagents.length > 0 && (
            <UsageRankedTable title="Subagents" rows={data.parsed.subagents} />
          )}
          {data.parsed.plugins.length > 0 && (
            <UsageRankedTable title="Plugins" rows={data.parsed.plugins} />
          )}
          {data.parsed.mcp_servers.length > 0 && (
            <UsageRankedTable title="MCP servers" rows={data.parsed.mcp_servers} />
          )}

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-[11px] text-muted-foreground">
              observed {ageLabel(data.observed_at, now)}
            </span>
            <RefreshButton loading={loading} onRefresh={onRefresh} />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <Popover
      trigger={trigger}
      content={content}
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) onRefresh();
      }}
      align={align}
    />
  );
}

function RefreshButton({ loading, onRefresh }: { loading: boolean; onRefresh: () => void }) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={loading}
      className={cn(
        'inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium',
        'hover:bg-foreground/10 disabled:opacity-50',
      )}
    >
      {loading
        ? <Loader2 className="h-3 w-3 animate-spin" />
        : <RefreshCw className="h-3 w-3" />}
      Refresh
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-mono">{v}</span>
    </div>
  );
}

function UsageRankedTable({
  title,
  rows,
}: {
  title: string;
  rows: { name: string; pct_used: number }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.pct_used));
  return (
    <Section title={title}>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2 text-xs">
          <span className="flex-1 truncate" title={r.name}>{r.name}</span>
          <div className="h-1.5 w-16 rounded-full bg-foreground/10 overflow-hidden">
            <div
              className="h-full bg-foreground/50"
              style={{ width: `${Math.max(2, (r.pct_used / max) * 100)}%` }}
            />
          </div>
          <span className="font-mono tabular-nums w-8 text-right text-muted-foreground">
            {r.pct_used}%
          </span>
        </div>
      ))}
    </Section>
  );
}
