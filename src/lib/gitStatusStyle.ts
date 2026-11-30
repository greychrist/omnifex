import { FileInput, FileMinus, FilePen, FilePlus, type LucideIcon } from 'lucide-react';
import type { GitChangedFileStatus, GitStatusCounts } from '@/lib/api';

export interface GitStatusStyle {
  Icon: LucideIcon;
  className: string;
}

export const GIT_MODIFIED_STYLE: GitStatusStyle = { Icon: FilePen, className: 'text-git-modified' };
export const GIT_ADDED_STYLE: GitStatusStyle = { Icon: FilePlus, className: 'text-git-added' };
export const GIT_DELETED_STYLE: GitStatusStyle = { Icon: FileMinus, className: 'text-git-deleted' };
export const GIT_UNTRACKED_STYLE: GitStatusStyle = { Icon: FilePlus, className: 'text-git-untracked' };

export const GIT_FILE_STATUS_STYLE: Record<GitChangedFileStatus, GitStatusStyle> = {
  modified: GIT_MODIFIED_STYLE,
  added: GIT_ADDED_STYLE,
  deleted: GIT_DELETED_STYLE,
  renamed: { Icon: FileInput, className: GIT_MODIFIED_STYLE.className },
  untracked: GIT_UNTRACKED_STYLE,
};

export const GIT_STATUS_ORDER: readonly GitChangedFileStatus[] = ['modified', 'added', 'renamed', 'deleted', 'untracked'];

export interface GitCountSummary {
  changed: number;
  added: number;
  deleted: number;
  untracked: number;
}

export function summarizeGitCounts(c: GitStatusCounts): GitCountSummary {
  return { changed: c.modified + c.renamed, added: c.added, deleted: c.deleted, untracked: c.untracked };
}

export function hasGitChanges(c: GitStatusCounts): boolean {
  return GIT_STATUS_ORDER.some((k) => c[k] > 0);
}

export const NO_GIT_CHANGES: GitStatusCounts = { modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0 };
