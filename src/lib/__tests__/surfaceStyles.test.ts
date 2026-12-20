import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SURFACE_CARD } from '../surfaceStyles';

describe('SURFACE_CARD edge', () => {
  it('draws its edge as a real border, not a spread box-shadow ring that WebKit drops on the sides', () => {
    expect(SURFACE_CARD).toContain('surface-card-edge');
    expect(SURFACE_CARD).not.toMatch(/0_0_0_1px/);
    expect(SURFACE_CARD).not.toMatch(/border-0/);
  });

  it('styles that edge in an unlayered rule, since the `* { border-color }` reset beats border-color utilities', () => {
    const css = readFileSync(join(__dirname, '../../styles.css'), 'utf8');
    expect(css).toMatch(/\.surface-card-edge\s*\{[^}]*border:\s*1px solid color-mix\(in oklch, var\(--color-muted-foreground\) 45%, transparent\)/);
  });
});
