import { describe, it, expect, vi } from 'vitest';
import { openDiffTab } from '../diffTab';
import type { Tab } from '@/contexts/TabContext';

function ctx(tabs: Partial<Tab>[] = []) {
  return {
    tabs: tabs as Tab[],
    addTab: vi.fn((_tab: Omit<Tab, 'id' | 'order' | 'createdAt' | 'updatedAt'>) => 'new-tab'),
    setActiveTab: vi.fn(),
  };
}

describe('openDiffTab', () => {
  it('adds a diff tab titled with the project, with the repo folder beneath', () => {
    const c = ctx([{ id: 't1', type: 'chat', projectPath: '/repos/omnifex' }]);
    expect(openDiffTab(c, { path: '/repos/omnifex', projectName: 'omnifex' })).toBe('new-tab');
    expect(c.addTab).toHaveBeenCalledExactlyOnceWith({
      type: 'diff',
      title: 'omnifex',
      subtitle: 'omnifex',
      projectPath: '/repos/omnifex',
      agent: 'claude',
      status: 'idle',
      hasUnsavedChanges: false,
    });
    expect(c.setActiveTab).not.toHaveBeenCalled();
  });

  it('uses the label it was given: a sub-repo or worktree name', () => {
    const c = ctx();
    openDiffTab(c, { path: '/repos/encompass/Backend', label: 'Backend', projectName: 'encompass' });
    expect(c.addTab.mock.calls[0][0]).toMatchObject({ title: 'encompass', subtitle: 'Backend', projectPath: '/repos/encompass/Backend' });
  });

  it('switches to the tab already open on that repo instead of adding another', () => {
    const c = ctx([{ id: 'd1', type: 'diff', projectPath: '/repos/omnifex' }]);
    expect(openDiffTab(c, { path: '/repos/omnifex', projectName: 'omnifex' })).toBe('d1');
    expect(c.setActiveTab).toHaveBeenCalledExactlyOnceWith('d1');
    expect(c.addTab).not.toHaveBeenCalled();
  });

  it('opens a second tab for a different repo', () => {
    const c = ctx([{ id: 'd1', type: 'diff', projectPath: '/repos/omnifex' }]);
    openDiffTab(c, { path: '/repos/win', projectName: 'win' });
    expect(c.addTab).toHaveBeenCalledOnce();
  });
});
