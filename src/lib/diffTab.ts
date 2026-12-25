import type { Tab } from '@/contexts/TabContext';

interface TabOpener {
  tabs: Tab[];
  addTab: (tab: Omit<Tab, 'id' | 'order' | 'createdAt' | 'updatedAt'>) => string;
  setActiveTab: (id: string) => void;
}

/** One diff tab per repo path: a second "View changes" on the same repo returns to the tab already open. */
export function openDiffTab(
  ctx: TabOpener,
  target: { path: string; label?: string; projectName: string },
): string {
  const existing = ctx.tabs.find((t) => t.type === 'diff' && t.projectPath === target.path);
  if (existing) {
    ctx.setActiveTab(existing.id);
    return existing.id;
  }
  return ctx.addTab({
    type: 'diff',
    title: target.projectName,
    subtitle: target.label ?? target.path.split('/').filter(Boolean).pop() ?? target.path,
    projectPath: target.path,
    agent: 'claude',
    status: 'idle',
    hasUnsavedChanges: false,
  });
}
