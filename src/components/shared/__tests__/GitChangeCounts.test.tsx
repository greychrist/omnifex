// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';

import { GitChangeCounts } from '@/components/shared/GitChangeCounts';
import { GIT_ADDED_STYLE, GIT_DELETED_STYLE, GIT_MODIFIED_STYLE, GIT_UNTRACKED_STYLE } from '@/lib/gitStatusStyle';
import type { GitStatusCounts } from '@/lib/api';

afterEach(() => { cleanup(); });

const counts = (over: Partial<GitStatusCounts>): GitStatusCounts =>
  ({ modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0, ...over });

function parts(c: GitStatusCounts) {
  const { container } = render(<GitChangeCounts counts={c} />);
  return Array.from(container.querySelectorAll('[data-git-count]')).map((el) => ({
    kind: el.getAttribute('data-git-count'),
    text: el.textContent,
    className: el.className,
    icon: el.querySelector('svg')?.getAttribute('class') ?? '',
  }));
}

describe('GitChangeCounts', () => {
  it('shows edits, additions, deletions and untracked files as four counts in that order', () => {
    expect(parts(counts({ modified: 2, added: 1, renamed: 1, deleted: 3, untracked: 4 }))).toEqual([
      { kind: 'changed', text: '3', className: expect.stringContaining(GIT_MODIFIED_STYLE.className), icon: expect.stringContaining('lucide-file-pen') },
      { kind: 'added', text: '1', className: expect.stringContaining(GIT_ADDED_STYLE.className), icon: expect.stringContaining('lucide-file-plus') },
      { kind: 'deleted', text: '3', className: expect.stringContaining(GIT_DELETED_STYLE.className), icon: expect.stringContaining('lucide-file-minus') },
      { kind: 'untracked', text: '4', className: expect.stringContaining(GIT_UNTRACKED_STYLE.className), icon: expect.stringContaining('lucide-file-plus') },
    ]);
  });

  it('leaves out a count that is zero', () => {
    expect(parts(counts({ deleted: 1 })).map((p) => p.kind)).toEqual(['deleted']);
  });
});
