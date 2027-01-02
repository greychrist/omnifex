import { useSyncExternalStore } from 'react';

import { computeLayoutMode, NARROW_CLASS, type LayoutMode } from '@/lib/layoutMode';

let current: LayoutMode = { narrow: false };
let listeners = new Set<() => void>();
let started = false;

function update(): void {
  const next = computeLayoutMode(window.innerWidth);
  if (next.narrow === current.narrow) return;
  current = next;
  document.documentElement.classList.toggle(NARROW_CLASS, next.narrow);
  for (const l of listeners) l();
}

function start(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  update();
  window.addEventListener('resize', update);
}

function subscribe(l: () => void): () => void {
  start();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

/** Test-only. */
export function __resetLayoutModeForTests(): void {
  if (typeof window !== 'undefined') window.removeEventListener('resize', update);
  current = { narrow: false };
  listeners = new Set();
  started = false;
}
