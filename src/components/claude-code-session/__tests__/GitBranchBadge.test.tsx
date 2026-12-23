// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';

import { GitBranchBadge } from '@/components/claude-code-session/GitBranchBadge';

afterEach(() => { cleanup(); });

const clean = { modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0 };

const base = {
  name: 'main',
  counts: { ...clean, modified: 2, untracked: 1 },
  color: null,
  isTrunk: true,
  path: '/repo',
};

function openPopover() {
  // The badge is only a popover trigger when `path` is supplied.
  fireEvent.click(screen.getByRole('button', { name: /main/i }));
}

describe('GitBranchBadge — view changes', () => {
  it('offers to open the diff viewer when a handler is supplied', () => {
    render(<GitBranchBadge {...base} onViewChanges={vi.fn()} />);
    openPopover();
    expect(screen.getByRole('button', { name: /view changes/i })).toBeTruthy();
  });

  it('calls the handler when pressed', () => {
    const onViewChanges = vi.fn();
    render(<GitBranchBadge {...base} onViewChanges={onViewChanges} />);
    openPopover();
    fireEvent.click(screen.getByRole('button', { name: /view changes/i }));
    expect(onViewChanges).toHaveBeenCalled();
  });

  it('offers nothing when no handler is supplied', () => {
    render(<GitBranchBadge {...base} />);
    openPopover();
    expect(screen.queryByRole('button', { name: /view changes/i })).toBeNull();
  });

  it('offers a branch comparison when the working tree is clean', () => {
    const onViewChanges = vi.fn();
    render(<GitBranchBadge {...base} counts={clean} onViewChanges={onViewChanges} />);
    openPopover();
    expect(screen.queryByRole('button', { name: /view changes/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /compare branches/i }));
    expect(onViewChanges).toHaveBeenCalled();
  });
});

describe('GitBranchBadge — bar size', () => {
  it('takes the status bar\'s text size, keeping its chip', () => {
    render(<GitBranchBadge {...base} size="bar" />);
    const chip = screen.getByRole('button', { name: /main/i });
    expect(chip.className).toContain('text-[10px]');
    expect(chip.className).not.toContain('text-[11px]');
    expect(chip.className).toContain('rounded');
    expect(chip.className).toContain('border');
  });

  it('keeps the header size by default', () => {
    render(<GitBranchBadge {...base} />);
    expect(screen.getByRole('button', { name: /main/i }).className).toContain('text-[11px]');
  });
});

describe('GitBranchBadge — long names', () => {
  it('cuts a long branch name short on the chip, keeping it whole in the tooltip', () => {
    render(<GitBranchBadge {...base} name="feature/JIRA-1234-a-really-long-branch-name" />);
    const label = screen.getByText('feature/JIRA-1234-a-really-long-branch-name', { selector: 'button span' });
    expect(label.className).toContain('truncate');
    expect(label.className).toContain('max-w-[24ch]');
    expect(screen.getByRole('button').getAttribute('title')).toContain('feature/JIRA-1234-a-really-long-branch-name');
  });
});

describe('GitBranchBadge — icon', () => {
  it('shows a branch by default and takes another icon when given', async () => {
    const { FolderGit2 } = await import('lucide-react');
    const { unmount } = render(<GitBranchBadge {...base} />);
    expect(screen.getByRole('button').querySelector('svg')!.getAttribute('class')).toContain('lucide-git-branch');
    unmount();
    render(<GitBranchBadge {...base} icon={FolderGit2} />);
    expect(screen.getByRole('button').querySelector('svg')!.getAttribute('class')).toContain('lucide-folder-git-2');
  });
});

describe('GitBranchBadge — icon', () => {
  it('draws the icon bare, in the chip\'s own color', () => {
    render(<GitBranchBadge {...base} />);
    const svg = screen.getByRole('button').querySelector('svg')!;
    expect(svg.parentElement!.tagName).toBe('BUTTON');
    expect(svg.getAttribute('class')).not.toContain('text-white');
  });
});

describe('GitBranchBadge — branch kind', () => {
  it('still calls main the trunk once it has a color of its own', () => {
    render(<GitBranchBadge {...base} color="#3b82f6" isTrunk={false} />);
    openPopover();
    expect(screen.getByText('Trunk branch')).toBeTruthy();
  });

  it('calls any other branch a feature branch', () => {
    render(<GitBranchBadge {...base} name="feat/x" color="#3b82f6" isTrunk={false} />);
    fireEvent.click(screen.getByRole('button', { name: /feat\/x/i }));
    expect(screen.getByText('Feature / topic branch')).toBeTruthy();
  });
});

describe('GitBranchBadge — text variant', () => {
  it('drops the chip: no border or fill, the branch color on the text alone', () => {
    render(<GitBranchBadge {...base} color="#ff0000" isTrunk={false} variant="text" />);
    const b = screen.getByRole('button');
    expect(b.className).not.toMatch(/(^|\s)(border|rounded)(\s|$)/);
    const style = b.getAttribute('style') ?? '';
    expect(style).toContain('rgb(255, 0, 0)');
    expect(style).not.toContain('background');
    expect(style).not.toContain('border');
  });

  it('sets the counts right after the name, with no rule between them', () => {
    render(<GitBranchBadge {...base} variant="text" />);
    const b = screen.getByRole('button');
    expect(b.querySelector('.w-px')).toBeNull();
  });

  it('names deletions in the tooltip apart from changes', () => {
    render(<GitBranchBadge {...base} counts={{ ...clean, modified: 1, added: 1, deleted: 2, untracked: 3 }} />);
    expect(screen.getByRole('button').getAttribute('title')).toBe('Git branch: main · 1 changed · 1 added · 2 deleted · 3 untracked');
  });

  it('holds the counts in one small badge', () => {
    render(<GitBranchBadge {...base} variant="text" />);
    const badge = screen.getByTestId('change-counts');
    expect(badge.className).toContain('rounded-sm');
    expect(badge.className).toMatch(/(^|\s)bg-/);
    expect(badge.textContent).toBe('21');
  });

  // The color carries `!`: the global `* { border-color }` reset outranks layered
  // border-color utilities.
  it('outlines the count badge', () => {
    render(<GitBranchBadge {...base} variant="text" />);
    const cls = screen.getByTestId('change-counts').className.split(' ');
    expect(cls).toContain('border');
    expect(cls.some((c) => /^border-foreground\/\d+!$/.test(c))).toBe(true);
  });

  it('adds the red deletion count to the badge', () => {
    render(<GitBranchBadge {...base} counts={{ ...clean, modified: 1, deleted: 2 }} variant="text" />);
    const deleted = screen.getByTestId('change-counts').querySelector('[data-git-count="deleted"]')!;
    expect(deleted.textContent).toBe('2');
    expect(deleted.className).toContain('text-git-deleted');
  });

  it('shows no count badge for a clean checkout', () => {
    render(<GitBranchBadge {...base} counts={clean} variant="text" />);
    expect(screen.queryByTestId('change-counts')).toBeNull();
  });

  it('keeps the rule between name and counts on a chip', () => {
    render(<GitBranchBadge {...base} />);
    expect(screen.getByRole('button').querySelector('.w-px')).not.toBeNull();
  });

  it('draws a trunk branch in the bar\'s own text color rather than a black chip', () => {
    render(<GitBranchBadge {...base} variant="text" />);
    const b = screen.getByRole('button');
    expect(b.className).not.toContain('bg-black');
    expect(b.getAttribute('style') ?? '').toBe('');
  });
});

describe('GitBranchBadge — popover', () => {
  it('heads the counts "Changes"', () => {
    render(<GitBranchBadge {...base} />);
    openPopover();
    expect(screen.getByText('Changes')).toBeTruthy();
    expect(screen.queryByText(/working tree/i)).toBeNull();
  });

  it('lists every kind of change in the diff list\'s own icon and color', () => {
    render(<GitBranchBadge {...base} counts={{ modified: 3, added: 1, renamed: 1, deleted: 2, untracked: 4 }} />);
    openPopover();
    const rows = [
      ['3 modified', 'text-git-modified', 'lucide-file-pen'],
      ['1 added', 'text-git-added', 'lucide-file-plus'],
      ['1 renamed', 'text-git-modified', 'lucide-file-input'],
      ['2 deleted', 'text-git-deleted', 'lucide-file-minus'],
      ['4 untracked', 'text-git-untracked', 'lucide-file-plus'],
    ];
    const shown = screen.getAllByTestId('change-kind');
    expect(shown.map((r) => r.textContent)).toEqual(rows.map(([t]) => t));
    shown.forEach((row, i) => {
      expect(row.className).toContain(rows[i][1]);
      expect(row.querySelector('svg')!.getAttribute('class')).toContain(rows[i][2]);
    });
  });

  it('leaves a kind with no files off the list', () => {
    render(<GitBranchBadge {...base} counts={{ ...clean, deleted: 1 }} />);
    openPopover();
    expect(screen.getAllByTestId('change-kind').map((r) => r.textContent)).toEqual(['1 deleted']);
  });

  it('offers to view a checkout whose only change is a deletion', () => {
    render(<GitBranchBadge {...base} counts={{ ...clean, deleted: 1 }} onViewChanges={vi.fn()} />);
    openPopover();
    expect(screen.getByRole('button', { name: /view changes/i })).toBeTruthy();
  });
});


describe('GitBranchBadge — color', () => {
  it('offers no color choice without a handler', () => {
    render(<GitBranchBadge {...base} />);
    openPopover();
    expect(screen.queryByLabelText('Branch color')).toBeNull();
  });

  it('reports the picked color once, when the picker settles, not while it is dragged', () => {
    const onColorChange = vi.fn();
    render(<GitBranchBadge {...base} onColorChange={onColorChange} />);
    openPopover();
    const well = screen.getByLabelText('Branch color');
    fireEvent.input(well, { target: { value: '#ef4444' } });
    expect(onColorChange).not.toHaveBeenCalled();
    fireEvent.change(well, { target: { value: '#ef4444' } });
    expect(onColorChange).toHaveBeenCalledTimes(1);
    expect(onColorChange).toHaveBeenCalledWith('#ef4444');
  });

  it('is a single well, with no row of preset swatches', () => {
    render(<GitBranchBadge {...base} onColorChange={() => {}} />);
    openPopover();
    expect(screen.getAllByLabelText('Branch color')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /select color/i })).toBeNull();
  });

  it('offers a reset only for a pinned color, and reports it as null', () => {
    const onColorChange = vi.fn();
    const { rerender } = render(<GitBranchBadge {...base} onColorChange={onColorChange} />);
    openPopover();
    expect(screen.queryByRole('button', { name: /default color/i })).toBeNull();
    rerender(<GitBranchBadge {...base} color="#ef4444" pinned onColorChange={onColorChange} />);
    fireEvent.click(screen.getByRole('button', { name: /default color/i }));
    expect(onColorChange).toHaveBeenCalledWith(null);
  });
});
