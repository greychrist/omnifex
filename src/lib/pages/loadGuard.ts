/**
 * A page shares the window's process, so one that never stops running freezes OmniFex, and a restored tab
 * would freeze it again on every launch. A mark set before loading and cleared once the window has answered
 * again tells the next launch to ask first.
 */
const key = (pageId: string): string => `omnifex.page.loading.${pageId}`;

export const loadGuard = {
  begin(pageId: string): void {
    try { localStorage.setItem(key(pageId), '1'); } catch { /* storage full or blocked: lose the guard, not the page */ }
  },
  clear(pageId: string): void {
    try { localStorage.removeItem(key(pageId)); } catch { /* as above */ }
  },
  wasStuck(pageId: string): boolean {
    try { return localStorage.getItem(key(pageId)) !== null; } catch { return false; }
  },
};
