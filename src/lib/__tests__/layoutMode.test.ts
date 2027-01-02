// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { computeLayoutMode, NARROW_CLASS, NARROW_MAX_WIDTH } from '@/lib/layoutMode';
import { __resetLayoutModeForTests, useLayoutMode } from '@/hooks/useLayoutMode';

const original = window.innerWidth;
const resize = (width: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.dispatchEvent(new Event('resize'));
};

afterEach(() => {
  resize(original);
  __resetLayoutModeForTests();
  document.documentElement.classList.remove(NARROW_CLASS);
});

describe('layout mode', () => {
  it('is narrow below the breakpoint only', () => {
    expect(computeLayoutMode(NARROW_MAX_WIDTH - 1)).toEqual({ narrow: true });
    expect(computeLayoutMode(NARROW_MAX_WIDTH)).toEqual({ narrow: false });
  });

  it('follows the window and mirrors itself onto <html>', () => {
    resize(1440);
    const { result } = renderHook(() => useLayoutMode());
    expect(result.current.narrow).toBe(false);
    act(() => { resize(700); });
    expect(result.current.narrow).toBe(true);
    expect(document.documentElement.classList.contains(NARROW_CLASS)).toBe(true);
    act(() => { resize(1440); });
    expect(result.current.narrow).toBe(false);
    expect(document.documentElement.classList.contains(NARROW_CLASS)).toBe(false);
  });
});
