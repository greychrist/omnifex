import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2, Plus, ChevronDown, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { PRICING_FIELDS, type ModelPricingInput, type ModelPricingRow } from '@/lib/pricing';
import { modelColor } from '@/lib/costChartPalette';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSaveStatus } from '@/components/settings-panels/saveStatus';

// Built-in rates are shown read-only, never copied into the table: a copy would pin this install to old rates.

type RateField = (typeof PRICING_FIELDS)[number]['row'];

interface DraftRow {
  pattern: string;
  effectiveFrom: string;
  label: string;
  contextWindow: string;
  longPromptAbove: string;
  rates: Partial<Record<RateField, string>>;
}

const EMPTY_DRAFT: DraftRow = {
  pattern: '',
  effectiveFrom: '1970-01-01',
  label: '',
  contextWindow: '',
  longPromptAbove: '',
  rates: {},
};

/** `""` means not set; 0 is a real rate (`<synthetic>` is priced at zero). */
function toNumber(v: string | undefined): number | undefined {
  if (v == null) return undefined;
  const t = v.trim();
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function fmt(v: number | undefined): string {
  return v == null ? '—' : `$${v}`;
}

function fmtWindow(v: number | undefined): string {
  if (v == null) return '—';
  if (v >= 1_000_000 && v % 1_000_000 === 0) return `${v / 1_000_000}M`;
  if (v >= 1_000 && v % 1_000 === 0) return `${v / 1_000}k`;
  return String(v);
}

export function ModelPricingEditor() {
  const [rows, setRows] = useState<ModelPricingRow[]>([]);
  const [shipped, setShipped] = useState<ModelPricingInput[]>([]);
  const [draft, setDraft] = useState<DraftRow>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const { track } = useSaveStatus();
  const [showShipped, setShowShipped] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [r, s] = await Promise.all([api.modelPricingList(), api.modelPricingShipped()]);
    setRows(r);
    setShipped(s);
  }, []);

  useEffect(() => {
    void reload()
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [reload]);

  const save = async () => {
    setError(null);
    const rates: Record<string, number> = {};
    for (const { row: field } of PRICING_FIELDS) {
      const n = toNumber(draft.rates[field]);
      if (n === undefined) continue;
      if (Number.isNaN(n)) { setError(`${field} is not a number`); return; }
      rates[field] = n;
    }
    const contextWindow = toNumber(draft.contextWindow);
    if (contextWindow !== undefined && Number.isNaN(contextWindow)) {
      setError('Context window is not a number');
      return;
    }
    const longPromptAbove = toNumber(draft.longPromptAbove);
    if (longPromptAbove !== undefined && Number.isNaN(longPromptAbove)) {
      setError('Long-prompt threshold is not a number');
      return;
    }

    const saved = await track(api.modelPricingUpsert({
      pattern: draft.pattern,
      effectiveFrom: draft.effectiveFrom,
      ...rates,
      ...(draft.label.trim() ? { label: draft.label.trim() } : {}),
      ...(contextWindow !== undefined ? { contextWindow } : {}),
      ...(longPromptAbove !== undefined ? { longPromptAbove } : {}),
    }));
    if (!saved) return;
    setDraft(EMPTY_DRAFT);
    await reload();
  };

  const remove = async (id: number) => {
    if (await track(api.modelPricingDelete(id))) await reload();
  };

  const shippedByPattern = useMemo(() => {
    const m = new Map<string, ModelPricingInput[]>();
    for (const s of shipped) {
      const list = m.get(s.pattern) ?? [];
      list.push(s);
      m.set(s.pattern, list);
    }
    return m;
  }, [shipped]);

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium">Model pricing</div>
      <p className="text-xs text-muted-foreground">
        Rates in USD per million tokens. A row states only what differs from the built-in
        table below — one wrong field is a one-field row, not a restated model. Patterns are
        model-id substrings, longest match wins (<code>fable-5-1</code> beats <code>fable</code>).
        Applies to the session cost widget, per-message costs, and the Cost Report on the next
        turn or rescan.
      </p>
      <p className="text-xs text-muted-foreground">
        For a price <em>change</em>, add a row with a new effective date rather than editing the
        old one. Editing in place re-prices every past day at the new rate the next time costs
        are rescanned.
      </p>

      {loading ? (
        <div className="text-xs text-muted-foreground">Loading…</div>
      ) : (
        <>
          {rows.length > 0 && (
            <div className="overflow-x-auto rounded border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="p-2 text-left font-medium">Pattern</th>
                    <th className="p-2 text-left font-medium">From</th>
                    {PRICING_FIELDS.map(({ row: f, label }) => (
                      <th key={f} className="p-2 text-right font-medium">{label}</th>
                    ))}
                    <th className="p-2 text-right font-medium">Long above</th>
                    <th className="p-2 text-right font-medium">Context</th>
                    <th className="p-2 text-left font-medium">Label</th>
                    <th className="p-2 text-left font-medium">Color</th>
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2 font-mono">{r.pattern}</td>
                      <td className="p-2 font-mono text-muted-foreground">{r.effectiveFrom}</td>
                      {PRICING_FIELDS.map(({ row: f }) => (
                        <td key={f} className="p-2 text-right tabular-nums">{fmt(r[f])}</td>
                      ))}
                      <td className="p-2 text-right tabular-nums">{fmtWindow(r.longPromptAbove)}</td>
                      <td className="p-2 text-right tabular-nums">{fmtWindow(r.contextWindow)}</td>
                      <td className="p-2">{r.label ?? '—'}</td>
                      <td className="p-2">
                        <span
                          className="inline-block h-3 w-3 rounded-sm align-middle"
                          style={{ background: modelColor(`claude-${r.pattern}`, 'light') }}
                          title={`Cost Report color for ${r.pattern}`}
                        />
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          aria-label={`Remove pricing row for ${r.pattern}`}
                          className="text-muted-foreground hover:text-red-400"
                          onClick={() => void remove(r.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-2 rounded border p-3">
            <div className="text-xs font-medium">Add or replace a row</div>
            <div className="flex flex-wrap gap-2">
              <Input
                className="h-8 w-40 text-xs"
                placeholder="pattern e.g. fable-5-1"
                aria-label="Model pattern"
                value={draft.pattern}
                onChange={(e) => setDraft((d) => ({ ...d, pattern: e.target.value }))}
              />
              <Input
                className="h-8 w-32 text-xs"
                placeholder="YYYY-MM-DD"
                aria-label="Effective from"
                value={draft.effectiveFrom}
                onChange={(e) => setDraft((d) => ({ ...d, effectiveFrom: e.target.value }))}
              />
              {PRICING_FIELDS.map(({ row: f, label }) => (
                <Input
                  key={f}
                  className="h-8 w-24 text-xs"
                  placeholder={label}
                  aria-label={label}
                  value={draft.rates[f] ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, rates: { ...d.rates, [f]: e.target.value } }))}
                />
              ))}
              <Input
                className="h-8 w-36 text-xs"
                placeholder="Long above e.g. 100000"
                aria-label="Long-prompt threshold"
                value={draft.longPromptAbove}
                onChange={(e) => setDraft((d) => ({ ...d, longPromptAbove: e.target.value }))}
              />
              <Input
                className="h-8 w-36 text-xs"
                placeholder="Chart label"
                aria-label="Chart label"
                value={draft.label}
                onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
              />
              <Input
                className="h-8 w-32 text-xs"
                placeholder="Context e.g. 1000000"
                aria-label="Context window"
                value={draft.contextWindow}
                onChange={(e) => setDraft((d) => ({ ...d, contextWindow: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => void save()}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Save row
              </Button>
              {error ? (
                <span className="text-xs text-red-400">{error}</span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Applies to the next priced turn and the next cost rescan.
                </span>
              )}
            </div>
          </div>

          <div>
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setShowShipped((v) => !v)}
            >
              {showShipped ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              Built-in rates ({shippedByPattern.size} models)
            </button>
            {showShipped && (
              <div className="mt-2 overflow-x-auto rounded border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-2 text-left font-medium">Pattern</th>
                      <th className="p-2 text-left font-medium">From</th>
                      {PRICING_FIELDS.map(({ row: f, label }) => (
                        <th key={f} className="p-2 text-right font-medium">{label}</th>
                      ))}
                      <th className="p-2 text-right font-medium">Long above</th>
                      <th className="p-2 text-right font-medium">Context</th>
                      <th className="p-2 text-left font-medium">Label</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipped.map((s) => (
                      <tr key={`${s.pattern}@${s.effectiveFrom}`} className="border-t">
                        <td className="p-2 font-mono">{s.pattern}</td>
                        <td className="p-2 font-mono text-muted-foreground">{s.effectiveFrom}</td>
                        {PRICING_FIELDS.map(({ row: f }) => (
                          <td key={f} className="p-2 text-right tabular-nums">{fmt(s[f])}</td>
                        ))}
                        <td className="p-2 text-right tabular-nums">{fmtWindow(s.longPromptAbove)}</td>
                        <td className="p-2 text-right tabular-nums">{fmtWindow(s.contextWindow)}</td>
                        <td className="p-2">{s.label ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="p-2 text-[11px] text-muted-foreground">
                  These ship with the app and improve with each release. They are not copied
                  into your table — add a row above to override one.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
