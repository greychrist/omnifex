import {
  CACHE_MULTIPLIERS,
  PRICING_FIELDS,
  ratePeriodFor,
  resolvePricing,
  type ModelPricingInput,
  type ModelPricingRow,
  type PricingRateField,
} from './pricing';

/** `own`: the row states this value itself. Otherwise it is inherited from a shorter pattern or derived. */
export interface PricingCell {
  value: number | undefined;
  own: boolean;
}

export interface PricingTableRow {
  key: string;
  source: 'yours' | 'built-in';
  /** Set on your rows only: the id to delete or replace. */
  id?: number;
  pattern: string;
  effectiveFrom: string;
  label: string | undefined;
  cells: Record<PricingRateField, PricingCell>;
  longPromptAbove: PricingCell;
  contextWindow: PricingCell;
  /** The row exactly as stored, to load into the editor. */
  input: ModelPricingInput;
}

const DERIVED_CACHE = {
  cacheReadPerM: 'read',
  cacheWrite5mPerM: 'write5m',
  cacheWrite1hPerM: 'write1h',
} as const;

function tableRow(
  input: ModelPricingInput,
  source: PricingTableRow['source'],
  userRows: readonly ModelPricingInput[],
  id?: number,
): PricingTableRow {
  const { row: resolved } = resolvePricing(input.pattern, input.effectiveFrom, userRows);
  const mult = ratePeriodFor(CACHE_MULTIPLIERS, input.effectiveFrom) ?? CACHE_MULTIPLIERS[0];
  const cell = (own: number | undefined, inherited: number | undefined): PricingCell =>
    own != null ? { value: own, own: true } : { value: inherited, own: false };

  const cells = {} as Record<PricingRateField, PricingCell>;
  for (const { row: field } of PRICING_FIELDS) {
    cells[field] = cell(input[field], resolved[field]);
    const multiplier = DERIVED_CACHE[field as keyof typeof DERIVED_CACHE];
    if (cells[field].value == null && multiplier && resolved.inputPerM != null) {
      cells[field] = { value: resolved.inputPerM * mult[multiplier], own: false };
    }
  }

  return {
    key: `${source}:${input.pattern}@${input.effectiveFrom}`,
    source,
    id,
    pattern: input.pattern,
    effectiveFrom: input.effectiveFrom,
    label: input.label ?? resolved.label,
    cells,
    longPromptAbove: cell(input.longPromptAbove, resolved.longPromptAbove),
    contextWindow: cell(input.contextWindow, resolved.contextWindow),
    input,
  };
}

/** Your rows first, then every built-in row, each resolved the way a cost on that row's date would be. */
export function buildPricingTable(
  userRows: readonly ModelPricingRow[],
  shipped: readonly ModelPricingInput[],
): PricingTableRow[] {
  return [
    ...userRows.map((r) => tableRow(r, 'yours', userRows, r.id)),
    ...shipped.map((r) => tableRow(r, 'built-in', [])),
  ];
}
