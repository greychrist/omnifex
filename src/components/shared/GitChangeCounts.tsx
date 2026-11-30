import * as React from 'react';
import { cn } from '@/lib/utils';
import type { GitStatusCounts } from '@/lib/api';
import {
  GIT_ADDED_STYLE,
  GIT_DELETED_STYLE,
  GIT_MODIFIED_STYLE,
  GIT_UNTRACKED_STYLE,
  summarizeGitCounts,
  type GitCountSummary,
  type GitStatusStyle,
} from '@/lib/gitStatusStyle';

const BUCKETS: readonly [keyof GitCountSummary, GitStatusStyle][] = [
  ['changed', GIT_MODIFIED_STYLE],
  ['added', GIT_ADDED_STYLE],
  ['deleted', GIT_DELETED_STYLE],
  ['untracked', GIT_UNTRACKED_STYLE],
];

export const GitChangeCounts: React.FC<{ counts: GitStatusCounts }> = ({ counts }) => {
  const summary = summarizeGitCounts(counts);
  return (
    <>
      {BUCKETS.map(([kind, { Icon, className }]) => summary[kind] > 0 && (
        <span key={kind} data-git-count={kind} className={cn('inline-flex shrink-0 items-center gap-0.5', className)}>
          <Icon className="w-3 h-3" />
          {summary[kind]}
        </span>
      ))}
    </>
  );
};
