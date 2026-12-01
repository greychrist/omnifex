import { describe, it, expect, vi } from 'vitest';
import { filterDependencyAnnotations } from '../../scripts/lib/rollup-warnings.mjs';

describe('filterDependencyAnnotations', () => {
  it('drops INVALID_ANNOTATION warnings raised inside node_modules', () => {
    const forward = vi.fn();
    filterDependencyAnnotations(
      { code: 'INVALID_ANNOTATION', id: '/repo/node_modules/zod/v4/core/util.js', message: 'x' },
      forward,
    );
    expect(forward).not.toHaveBeenCalled();
  });

  it('forwards INVALID_ANNOTATION warnings from our own code', () => {
    const forward = vi.fn();
    const warning = { code: 'INVALID_ANNOTATION', id: '/repo/daemon/foo.ts', message: 'x' };
    filterDependencyAnnotations(warning, forward);
    expect(forward).toHaveBeenCalledWith(warning);
  });

  it('forwards every other warning, dependency or not', () => {
    const forward = vi.fn();
    const warning = { code: 'CIRCULAR_DEPENDENCY', id: '/repo/node_modules/a/index.js', message: 'x' };
    filterDependencyAnnotations(warning, forward);
    expect(forward).toHaveBeenCalledWith(warning);
  });
});
