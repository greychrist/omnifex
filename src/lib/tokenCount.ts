const SUFFIX: Record<string, number> = { '': 1, k: 1_000, m: 1_000_000 };

/** Reads what people type for a token count: `300000`, `300,000`, `300 000`, `300k`, `1.5m`. */
export function parseTokenCount(text: string): number | null {
  const match = /^(\d+(?:\.\d+)?)([km]?)$/i.exec(text.trim().replace(/[,\s]/g, ''));
  if (!match) return null;
  return Math.round(Number(match[1]) * SUFFIX[match[2].toLowerCase()]);
}

export function formatTokenCount(n: number): string {
  return n.toLocaleString('en-US');
}
