export const NARROW_MAX_WIDTH = 900;

export interface LayoutMode {
  narrow: boolean;
}

export function computeLayoutMode(width: number): LayoutMode {
  return { narrow: width < NARROW_MAX_WIDTH };
}

export const NARROW_CLASS = 'omnifex-narrow';
