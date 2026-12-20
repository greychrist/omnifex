import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { PRICING_FIELDS, type ModelPricingInput, type ModelPricingRow, type PricingRateField } from '@/lib/pricing';
import { buildPricingTable, type PricingCell, type PricingTableRow } from '@/lib/pricingTable';
import { modelColor } from '@/lib/costChartPalette';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useSaveStatus } from '@/components/settings-panels/saveStatus';
import { SettingsCard } from '@/components/ui/settings-card';

type Filter = 'all' | 'yours' | 'built-in';

interface DraftRow {
  pattern: string;
  effectiveFrom: string;
  label: string;
  contextWindow: string;
  longPromptAbove: string;
  rates: Partial<Record<PricingRateField, string>>;
}

const EMPTY_DRAFT: DraftRow = {
  pattern: '',
  effectiveFrom: '1970-01-01',
  label: '',
  contextWindow: '',
  longPromptAbove: '',
  rates: {},
};

const LABEL_OF = Object.fromEntries(PRICING_FIELDS.map((f) => [f.row, f.label])) as Record<PricingRateField, string>;

// Border-color utilities lose to the global `* { border-color }` reset, so lines are inline.
const LINE = { borderBottom: '1px solid var(--color-border)' };
const HEAD_LINE = { borderBottom: '1px solid color-mix(in oklch, var(--color-muted-foreground) 35%, transparent)' };

function draftFrom(input: ModelPricingInput): DraftRow {
  const str = (v: number | undefined) => (v == null ? '' : String(v));
  const rates: DraftRow['rates'] = {};
  for (const { row: f } of PRICING_FIELDS) rates[f] = str(input[f]);
  return {
    pattern: input.pattern,
    effectiveFrom: input.effectiveFrom,
    label: input.label ?? '',
    contextWindow: str(input.contextWindow),
    longPromptAbove: str(input.longPromptAbove),
    rates,
  };
}

/** `""` means not set; 0 is a real rate (`<synthetic>` is priced at zero). */
function toNumber(v: string | undefined): number | undefined {
  if (v == null) return undefined;
  const t = v.trim();
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function fmtRate(v: number): string {
  const s = String(Number(v.toFixed(4)));
  const decimals = s.split('.')[1]?.length ?? 0;
  return `$${decimals === 1 ? v.toFixed(2) : s}`;
}

function fmtWindow(v: number): string {
  if (v >= 1_000_000 && v % 1_000_000 === 0) return `${v / 1_000_000}M`;
  if (v >= 1_000 && v % 1_000 === 0) return `${v / 1_000}k`;
  return String(v);
}

function Value({ cell, format }: { cell: PricingCell; format: (v: number) => string }) {
  if (cell.value == null) return <span className="text-muted-foreground/60">—</span>;
  return (
    <span
      data-inherited={cell.own ? undefined : 'true'}
      className={cell.own ? 'text-foreground' : 'text-muted-foreground'}
    >
      {format(cell.value)}
    </span>
  );
}

function DraftInput({ label, value, onChange, className, placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}) {
  return (
    <input
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'h-7 w-full min-w-0 rounded border border-input bg-background px-1.5 text-right text-[11.5px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring',
        className,
      )}
    />
  );
}

export function ModelPricingEditor() {
  const [rows, setRows] = useState<ModelPricingRow[]>([]);
  const [shipped, setShipped] = useState<ModelPricingInput[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<DraftRow | null>(null);
  const [editing, setEditing] = useState<ModelPricingRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { track } = useSaveStatus();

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

  const table = useMemo(() => buildPricingTable(rows, shipped), [rows, shipped]);
  const visible = table.filter((r) =>
    (filter === 'all' || r.source === filter)
    && (!query.trim() || `${r.pattern} ${r.label ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())));

  const openDraft = (next: DraftRow, row: ModelPricingRow | null) => {
    setError(null);
    setEditing(row);
    setDraft(next);
  };
  const closeDraft = () => {
    setError(null);
    setEditing(null);
    setDraft(null);
  };

  const save = async () => {
    if (!draft) return;
    setError(null);
    const rates: Record<string, number> = {};
    for (const { row: field, label } of PRICING_FIELDS) {
      const n = toNumber(draft.rates[field]);
      if (n === undefined) continue;
      if (Number.isNaN(n)) { setError(`${label} is not a number`); return; }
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
    // Rows are keyed by pattern and date: a changed key wrote a new row beside the old one.
    if (editing && (editing.pattern !== draft.pattern || editing.effectiveFrom !== draft.effectiveFrom)) {
      await track(api.modelPricingDelete(editing.id));
    }
    closeDraft();
    await reload();
  };

  const remove = async (id: number) => {
    if (await track(api.modelPricingDelete(id))) await reload();
  };

  const setRate = (field: PricingRateField) => (v: string) =>
    setDraft((d) => (d ? { ...d, rates: { ...d.rates, [field]: v } } : d));
  const rateInput = (field: PricingRateField, placeholder = '$') =>
    draft && <DraftInput label={LABEL_OF[field]} placeholder={placeholder} value={draft.rates[field] ?? ''} onChange={setRate(field)} />;

  const yoursCount = rows.length;
  const filterButton = (value: Filter, label: string) => (
    <button
      type="button"
      aria-pressed={filter === value}
      onClick={() => setFilter(value)}
      className={cn(
        'rounded px-2.5 py-0.5 text-[11.5px]',
        filter === value ? 'bg-background text-foreground' : 'text-muted-foreground hover:text-foreground',
      )}
      style={filter === value
        ? { boxShadow: 'inset 0 0 0 1px color-mix(in oklch, var(--color-muted-foreground) 60%, transparent)' }
        : undefined}
    >
      {label}
    </button>
  );

  return (
    <SettingsCard
      title="Model pricing"
      description="USD per million tokens. Built-in rates, with your rows on top."
      bodyClassName="p-0"
      actions={
        <>
          <div role="group" aria-label="Show" className="flex rounded-md bg-background/60 p-0.5">
            {filterButton('all', 'All')}
            {filterButton('yours', `Yours · ${yoursCount}`)}
            {filterButton('built-in', `Built-in · ${shipped.length}`)}
          </div>
          <label className="flex h-7 items-center gap-1.5 rounded-md border border-input bg-background px-2 text-muted-foreground">
            <Search aria-hidden className="h-3 w-3" />
            <input
              aria-label="Filter models"
              placeholder="Filter models"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-28 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
            />
          </label>
        </>
      }
    >
      {loading ? (
        <div className="px-3.5 py-3 text-xs text-muted-foreground">Loading…</div>
      ) : (
        <>
          <div className="overflow-x-auto px-1 pt-0.5">
            <table aria-label="Model pricing" className="w-full border-separate border-spacing-0 text-xs tabular-nums">
              <thead>
                <tr className="text-muted-foreground">
                  {[
                    ['Model', 'w-[16%] text-left'], ['From', 'w-[9%] text-left'], ['Input', 'w-[6.5%]'], ['Output', 'w-[6.5%]'],
                    ['Cache read', 'w-[7%]'], ['Write 5m', 'w-[7%]'], ['Write 1h', 'w-[7%]'], ['Fast in / out', 'w-[9%]'],
                    ['Long prompt', 'w-[10.5%]'], ['Context', 'w-[6.5%]'], ['Source', 'w-[7%] text-left'], ['', 'w-[8%]'],
                  ].map(([name, cls]) => (
                    <th key={name || 'actions'} scope="col" style={HEAD_LINE} className={cn('whitespace-nowrap px-2.5 py-2 text-right font-medium', cls)}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <PricingRow
                    key={r.key}
                    row={r}
                    onOverride={() => openDraft({ ...EMPTY_DRAFT, pattern: r.pattern }, null)}
                    onEdit={() => {
                      const stored = rows.find((u) => u.id === r.id);
                      if (stored) openDraft(draftFrom(stored), stored);
                    }}
                    onRemove={() => { if (r.id != null) void remove(r.id); }}
                  />
                ))}
              </tbody>
              <tfoot>
                {draft ? (
                  <tr aria-label="New pricing row" className="bg-foreground/[0.04] align-top">
                    <td className="px-2.5 py-2"><DraftInput label="Model pattern" placeholder="pattern" value={draft.pattern} onChange={(v) => setDraft({ ...draft, pattern: v })} className="text-left font-mono" /></td>
                    <td className="px-2.5 py-2"><DraftInput label="Effective from" placeholder="YYYY-MM-DD" value={draft.effectiveFrom} onChange={(v) => setDraft({ ...draft, effectiveFrom: v })} className="text-left font-mono" /></td>
                    <td className="px-2.5 py-2">{rateInput('inputPerM')}</td>
                    <td className="px-2.5 py-2">{rateInput('outputPerM')}</td>
                    <td className="px-2.5 py-2">{rateInput('cacheReadPerM')}</td>
                    <td className="px-2.5 py-2">{rateInput('cacheWrite5mPerM')}</td>
                    <td className="px-2.5 py-2">{rateInput('cacheWrite1hPerM')}</td>
                    <td className="px-2.5 py-2"><div className="flex gap-1">{rateInput('fastInputPerM', 'in')}{rateInput('fastOutputPerM', 'out')}</div></td>
                    <td className="px-2.5 py-2">
                      <div className="flex gap-1">
                        <DraftInput label="Long-prompt threshold" placeholder="above" value={draft.longPromptAbove} onChange={(v) => setDraft({ ...draft, longPromptAbove: v })} />
                        {rateInput('longInputPerM', 'in')}
                        {rateInput('longOutputPerM', 'out')}
                      </div>
                    </td>
                    <td className="px-2.5 py-2"><DraftInput label="Context window" placeholder="tokens" value={draft.contextWindow} onChange={(v) => setDraft({ ...draft, contextWindow: v })} /></td>
                    <td className="px-2.5 py-2"><DraftInput label="Chart label" placeholder="label" value={draft.label} onChange={(v) => setDraft({ ...draft, label: v })} className="text-left" /></td>
                    <td className="px-2.5 py-2">
                      <div className="flex justify-end gap-1">
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[11.5px] text-muted-foreground" onClick={closeDraft}>Cancel</Button>
                        <Button type="button" size="sm" className="h-7 px-2.5 text-[11.5px]" onClick={() => void save()}>Save</Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={12} className="px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => openDraft(EMPTY_DRAFT, null)}
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <Plus aria-hidden className="h-3.5 w-3.5" /> Add row
                      </button>
                    </td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
          <div
            className="flex flex-wrap gap-x-5 gap-y-1 px-3.5 pt-2.5 pb-3 text-[11.5px] leading-relaxed text-muted-foreground"
            style={{ borderTop: '1px solid var(--color-border)' }}
          >
            {error && <span className="w-full text-red-400">{error}</span>}
            <span>Dim values come from a shorter pattern or the cache multipliers. A row states only what differs.</span>
            <span>
              From 1970-01-01 corrects all past costs; a later date starts a price change that day. Editing a row in
              place re-prices every day it covers on the next rescan.
            </span>
            <span className="ml-auto">Showing {visible.length} of {table.length} rows</span>
          </div>
        </>
      )}
    </SettingsCard>
  );
}

function PricingRow({ row, onOverride, onEdit, onRemove }: {
  row: PricingTableRow;
  onOverride: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const yours = row.source === 'yours';
  const { cells } = row;
  const cell = 'whitespace-nowrap px-2.5 py-1.5 text-right';
  return (
    <tr className={yours ? 'bg-blue-400/[0.07]' : undefined}>
      <th scope="row" style={{ ...LINE, ...(yours ? { boxShadow: 'inset 2px 0 0 rgb(96 165 250)' } : {}) }} className="px-2.5 py-1.5 text-left font-medium">
        <div className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-sm" style={{ background: modelColor(`claude-${row.pattern}`, 'light') }} />
          <span data-pattern className="font-mono text-foreground">{row.pattern}</span>
        </div>
        {row.label && <div className="mt-0.5 pl-3.5 text-[11px] font-normal text-muted-foreground">{row.label}</div>}
      </th>
      <td style={LINE} className="px-2.5 py-1.5 text-left font-mono text-[11.5px] text-muted-foreground">{row.effectiveFrom}</td>
      {(['inputPerM', 'outputPerM', 'cacheReadPerM', 'cacheWrite5mPerM', 'cacheWrite1hPerM'] as const).map((f) => (
        <td key={f} style={LINE} className={cell}><Value cell={cells[f]} format={fmtRate} /></td>
      ))}
      <td style={LINE} className={cell}>
        {cells.fastInputPerM.value == null && cells.fastOutputPerM.value == null
          ? <span className="text-muted-foreground/60">—</span>
          : <><Value cell={cells.fastInputPerM} format={fmtRate} /> / <Value cell={cells.fastOutputPerM} format={fmtRate} /></>}
      </td>
      <td style={LINE} className={cell}>
        {row.longPromptAbove.value == null ? (
          <span className="text-muted-foreground/60">—</span>
        ) : (
          <>
            <div><Value cell={cells.longInputPerM} format={fmtRate} /> / <Value cell={cells.longOutputPerM} format={fmtRate} /></div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">above <Value cell={row.longPromptAbove} format={fmtWindow} /></div>
          </>
        )}
      </td>
      <td style={LINE} className={cell}><Value cell={row.contextWindow} format={fmtWindow} /></td>
      <td style={LINE} className="px-2.5 py-1.5 text-left">
        {yours ? (
          <span className="inline-block rounded-full bg-blue-400/15 px-2 py-px text-[11px] text-blue-200" style={{ boxShadow: 'inset 0 0 0 1px rgb(96 165 250 / 0.45)' }}>Yours</span>
        ) : (
          <span className="text-muted-foreground">Built-in</span>
        )}
      </td>
      <td style={LINE} className="px-2 py-1 text-right">
        {yours ? (
          <div className="flex justify-end">
            <button type="button" aria-label={`Edit ${row.pattern}`} onClick={onEdit} className="rounded p-1 text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
              <Pencil aria-hidden className="h-3.5 w-3.5" />
            </button>
            <button type="button" aria-label={`Remove ${row.pattern}`} onClick={onRemove} className="rounded p-1 text-muted-foreground hover:bg-foreground/5 hover:text-red-400">
              <Trash2 aria-hidden className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button type="button" aria-label={`Override ${row.pattern}`} onClick={onOverride} className="rounded px-1.5 py-0.5 text-[11.5px] text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
            Override
          </button>
        )}
      </td>
    </tr>
  );
}
