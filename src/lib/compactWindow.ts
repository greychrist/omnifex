import type { SessionContextUsage } from '@/lib/api';

export type CompactWindowSource = 'env' | 'settings' | 'auto' | 'default';

export interface CompactWindow {
  window: number;
  modelWindow: number;
  compactAt: number | null;
  source: CompactWindowSource | undefined;
  capped: boolean;
}

const SOURCES: Record<string, CompactWindowSource> = {
  env: 'env',
  settings: 'settings',
  experiment: 'auto',
  clientdata: 'auto',
  auto: 'auto',
  'model-default': 'default',
  'unknown-model': 'default',
};

const SOURCE_LABEL: Record<CompactWindowSource, string> = {
  env: 'CLAUDE_CODE_AUTO_COMPACT_WINDOW',
  settings: 'your setting',
  auto: 'Claude Code auto',
  default: 'model default',
};

/** The CLI reports the window it compacts within, never the model's own maximum once that window is lowered: the catalog supplies that. */
export function readCompactWindow(
  usage: SessionContextUsage | null | undefined,
  modelWindow: number | undefined,
): CompactWindow | null {
  if (usage?.autoCompactThreshold === undefined || usage.maxTokens <= 0) return null;
  const window = usage.maxTokens;
  const fullWindow = modelWindow !== undefined && modelWindow > window ? modelWindow : window;
  return {
    window,
    modelWindow: fullWindow,
    compactAt: usage.isAutoCompactEnabled === false ? null : usage.autoCompactThreshold,
    source: usage.autocompactSource !== undefined ? SOURCES[usage.autocompactSource] : undefined,
    capped: fullWindow > window,
  };
}

function formatWindow(n: number): string {
  if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(2))}M`;
  return `${Math.round(n / 1_000)}k`;
}

export function compactWindowText(cw: CompactWindow): string {
  const parts = [
    cw.compactAt === null ? 'auto-compact off' : `compacts at ${formatWindow(cw.compactAt)}`,
    cw.capped
      ? `window ${formatWindow(cw.window)} of ${formatWindow(cw.modelWindow)}`
      : `full ${formatWindow(cw.window)} window`,
  ];
  if (cw.source) parts.push(SOURCE_LABEL[cw.source]);
  return parts.join(' · ');
}
